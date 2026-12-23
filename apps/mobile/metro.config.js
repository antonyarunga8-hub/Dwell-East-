// Expo's default Metro config detects the pnpm monorepo (workspace packages are TypeScript sources).
const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
config.resolver.unstable_enablePackageExports = true;
module.exports = config;
