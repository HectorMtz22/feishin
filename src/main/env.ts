export const disableAutoUpdates = () => {
    return process.env['DISABLE_AUTO_UPDATES'] || isMacSandbox();
};

// True for the Electron MAS build variant, which runs inside the Apple App Sandbox
export const isMacSandbox = () => {
    return Boolean(process.mas);
};

export const isMacOS = () => {
    return process.platform === 'darwin';
};

export const isWindows = () => {
    return process.platform === 'win32';
};

export const isLinux = () => {
    return process.platform === 'linux';
};
