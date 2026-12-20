const path = require("node:path")
const { getDefaultConfig } = require("expo/metro-config")

const config = getDefaultConfig(__dirname)

if (process.platform === "win32") {
  const installedDependencies = path.resolve(__dirname, "../../node_modules")
  config.watchFolders = config.watchFolders.filter(
    (dir) => dir !== installedDependencies
  )
}

config.resolver.blockList = [
  ...config.resolver.blockList,
  /[\\/]apps[\\/](?:admin|web)[\\/]\.next(?:[\\/]|$)/,
]

module.exports = config
