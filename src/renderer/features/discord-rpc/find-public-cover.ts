import type { QueueSong } from '/@/shared/types/domain-types';

import { logger } from '/@/renderer/utils/logger';

const REQUEST_TIMEOUT_MS = 5000;

interface ItunesAlbum {
    artistName?: string;
    artworkUrl100?: string;
    collectionName?: string;
}

const normalize = (value: string) =>
    value
        .normalize('NFKD')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]/gu, '');

const EDITION_SUFFIX_REGEX =
    /[\s:,-]+((super )?deluxe|expanded|remastered|(\d+\w* )?anniversary)( edition| version)?$/i;

// Drops edition details, e.g. "Album (Deluxe) [FLAC]", "Album: Deluxe Edition", "Album - EP"
const stripEdition = (value: string) =>
    value
        .replace(/\s*(\([^)]*\)|\[[^\]]*\])/g, '')
        .replace(/\s+(- )?(single|ep)$/i, '')
        .replace(EDITION_SUFFIX_REGEX, '');

const normalizeBase = (value: string) => normalize(stripEdition(value));

// Editions that are a different recording, so their cover would be misleading
const VARIANT_REGEX = /\b(acoustic|instrumental|karaoke|live|tribute)\b/i;
const REMIX_REGEX = /\bremix(es)?\b/i;

export const pickItunesCover = (
    results: ItunesAlbum[],
    artists: string[],
    album: string,
): null | string => {
    const wantedArtists = artists.map(normalize).filter(Boolean);
    if (!normalize(album)) return null;

    const byArtist = results.filter((result) => {
        const found = normalize(result.artistName ?? '');
        return (
            found &&
            wantedArtists.some((wanted) => found.includes(wanted) || wanted.includes(found))
        );
    });

    const sameAlbum = byArtist.filter(
        (r) =>
            normalizeBase(album) !== '' &&
            VARIANT_REGEX.test(r.collectionName ?? '') === VARIANT_REGEX.test(album) &&
            normalizeBase(r.collectionName ?? '') === normalizeBase(album),
    );

    // Prefer the exact edition, then another edition, and a remix edition only as a last resort
    const match =
        byArtist.find((r) => normalize(r.collectionName ?? '') === normalize(album)) ??
        sameAlbum.find(
            (r) => REMIX_REGEX.test(r.collectionName ?? '') === REMIX_REGEX.test(album),
        ) ??
        sameAlbum[0];

    return match?.artworkUrl100?.replace(/\/100x100bb\./, '/512x512bb.') ?? null;
};

const searchItunes = async (entity: 'album' | 'song', term: string) => {
    const params = new URLSearchParams({ entity, limit: '25', term });
    const response = await fetch(`https://itunes.apple.com/search?${params}`, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`iTunes search failed with status ${response.status}`);

    return ((await response.json()).results ?? []) as ItunesAlbum[];
};

const findOnItunes = async (song: QueueSong, album: string) => {
    const albumArtist = song.albumArtists[0]?.name;
    const trackArtist = song.artists[0]?.name;
    // Track artists cover compilations, where the album artist is "Various Artists"
    const artists = [albumArtist, trackArtist].filter((name) => Boolean(name));
    if (artists.length === 0) return null;

    // Album search misses many albums that song search finds
    const title = stripEdition(song.name) || song.name;
    const songs = await searchItunes('song', `${trackArtist || albumArtist} ${title}`);
    const cover = pickItunesCover(songs, artists, album);
    if (cover) return cover;

    const base = stripEdition(album) || album;
    const albums = await searchItunes('album', `${albumArtist || trackArtist} ${base}`);
    return pickItunesCover(albums, artists, album);
};

const findOnCoverArtArchive = async (mbzAlbumId: string) => {
    const url = `https://coverartarchive.org/release/${encodeURIComponent(mbzAlbumId)}/front-500`;
    const response = await fetch(url, {
        method: 'HEAD',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (response.ok) return url;
    if (response.status === 404) return null;
    throw new Error(`Cover Art Archive failed with status ${response.status}`);
};

const cache = new Map<string, null | string>();

// Finds a cover URL that Discord can load without access to the music server
export const findPublicCover = async (song: QueueSong): Promise<null | string> => {
    const { album, mbzAlbumId } = song;
    const key = song.albumId || song.id;
    const cached = cache.get(key);
    if (cached !== undefined) return cached;

    let failed = false;
    const attempt = async (source: string, find: () => Promise<null | string>) => {
        try {
            return await find();
        } catch (error) {
            failed = true;
            logger.warn('Discord RPC cover lookup failed', { error, source });
            return null;
        }
    };

    let cover: null | string = null;
    if (album) {
        cover = await attempt('iTunes', () => findOnItunes(song, album));
    }
    if (!cover && mbzAlbumId) {
        cover = await attempt('Cover Art Archive', () => findOnCoverArtArchive(mbzAlbumId));
    }

    // Retry on the next update if a miss was caused by a failed request
    if (cover || !failed) cache.set(key, cover);
    return cover;
};
