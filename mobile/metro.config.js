const { getDefaultConfig } = require("expo/metro-config");
const config = getDefaultConfig(__dirname);

// Worktrees can share the Metro cache, even when the API address changes.
config.cacheVersion = [
  config.cacheVersion,
  "temp-nutrition",
  process.env.EXPO_PUBLIC_MOBILE_API || "local",
].join(":");
const block = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(block) ? block : block ? [block] : []),
  /[/\\]\.data([/\\]|$)/,
  /[/\\]\.env(\..*)?$/,
];
module.exports = config;
