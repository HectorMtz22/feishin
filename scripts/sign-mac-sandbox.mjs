import { execFileSync } from 'child_process';
import { readdirSync, readFileSync, realpathSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';

/**
 * Electron-builder afterPack hook for electron-builder-sandbox.yml
 * Signs the app ad-hoc with the App Sandbox entitlements, innermost bundles first
 * The Discord socket path is specific to the macOS user running the build
 */

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
const sign = (target, entitlements) => {
    const args = ['--force', '--sign', '-'];
    if (entitlements) args.push('--entitlements', entitlements);
    execFileSync('codesign', [...args, target], { stdio: 'inherit' });
};

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export default async function signMacSandbox(context) {
    const app = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
    const userTempDir = realpathSync(
        execFileSync('getconf', ['DARWIN_USER_TEMP_DIR'], { encoding: 'utf8' }).trim(),
    );
    const appEntitlements = path.join(tmpdir(), `feishin-sandbox-${process.pid}.plist`);
    writeFileSync(
        appEntitlements,
        readFileSync('build/entitlements.sandbox.plist', 'utf8').replace(
            '__USER_TEMP_DIR__',
            userTempDir,
        ),
    );
    writeFileSync(path.join(app, 'Contents/Resources/discord-ipc-dir'), userTempDir);

    const nestedDirs = ['Contents/Frameworks', 'Contents/Library/LoginItems'];

    for (const dir of nestedDirs.map((nested) => path.join(app, nested))) {
        for (const name of readdirSync(dir)) {
            const isHelper = name.endsWith('.app');
            sign(
                path.join(dir, name),
                isHelper ? 'build/entitlements.sandbox.inherit.plist' : undefined,
            );
        }
    }

    sign(app, appEntitlements);
    execFileSync('codesign', ['--verify', '--deep', '--strict', app], { stdio: 'inherit' });
}
