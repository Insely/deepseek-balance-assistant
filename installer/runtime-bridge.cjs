/** GUI-only entry: use the official CLI implementation without its terminal signal setup. */
const path = require('node:path')
const { pathToFileURL } = require('node:url')

async function main() {
  const [cli, resources, ...args] = process.argv.slice(2)
  if (!cli || !resources || !path.isAbsolute(cli) || !path.isAbsolute(resources)) throw new Error('ERR_DSH_GUI_CLI_ARGUMENTS: invalid Harness runtime paths')
  process.argv = [process.execPath, cli, ...args]
  const runtime = await import(pathToFileURL(cli).href)
  if (typeof runtime.runDesktopCli !== 'function') throw new Error('ERR_DSH_GUI_CLI_UNSUPPORTED: this Harness version does not export its Desktop CLI interface')
  const supportDir = path.join(resources, 'runtime')
  // Older Desktop builds require (runtimeDir, supportDir); newer builds only take supportDir.
  // Select before calling: never retry a failed package operation with a different signature.
  if (runtime.runDesktopCli.length === 2) {
    const runtimeDir = path.resolve(path.dirname(cli), '../../../..')
    await runtime.runDesktopCli(runtimeDir, supportDir)
  } else if (runtime.runDesktopCli.length === 1) {
    await runtime.runDesktopCli(supportDir)
  } else {
    throw new Error(`ERR_DSH_GUI_CLI_UNSUPPORTED: unsupported Desktop CLI signature (${runtime.runDesktopCli.length} parameters)`)
  }
}

main().catch(error => { console.error(error.stack || error.message); process.exitCode = 1 })
