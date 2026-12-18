const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Drizzle migrations (.sql) are bundled as source; the prebuilt food database (.db) as an asset.
config.resolver.sourceExts.push('sql');
config.resolver.assetExts.push('db');

module.exports = config;
