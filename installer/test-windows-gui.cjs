/* Windows CI only: invoke the delivered bridge using a real console-free Electron child. */
const { app } = require('electron')
const { mkdtemp, mkdir, writeFile, readFile, rm } = require('node:fs/promises')
const path = require('node:path')
const assert = require('node:assert/strict')

app.whenReady().then(async () => {
  let dir
  try {
    if (process.platform !== 'win32') throw new Error('Windows-only acceptance test')
    const { installationPlan, runPlan } = await import('./core.mjs')
    dir = await mkdtemp(path.join(app.getPath('temp'), '余额 GUI & % ! '))
    const resources = path.join(dir, 'resources'), runtimeDir = path.join(resources, 'app', 'dsh'), resultFile = path.join(dir, 'received.json')
    await mkdir(resources)
    const archive = path.join(dir, '插件 & %NAME% !.tgz'), storeDir = path.join(dir, '缓存库 & 中文', 'v11')
    for (const arity of [1, 2]) {
      const cli = path.join(runtimeDir, 'node_modules', '@deepseek-ai', 'dsh-desktop-host', 'lib', `cli-${arity}.mjs`)
      await mkdir(path.dirname(cli), { recursive: true })
      const parameters = arity === 1 ? 'support' : 'runtimeDir,support'
      const runtimeValue = arity === 1 ? 'null' : 'runtimeDir'
      await writeFile(cli, `import {writeFile} from 'node:fs/promises';\nimport {join} from 'node:path';\nif(import.meta.main)throw Error('console-only entry must not execute');\nexport async function runDesktopCli(${parameters}){join(support,'pnpm');await writeFile(${JSON.stringify(resultFile)},JSON.stringify({support,runtimeDir:${runtimeValue},args:process.argv.slice(1),tty:!!process.stdin.isTTY}))}`)
      const desktop = { executable: process.execPath, resources, cli }
      const plan = installationPlan(desktop, { action: 'install', archive, storeDir, bootstrap: path.join(__dirname, 'runtime-bridge.cjs'), cwd: dir, env: { ...process.env, ELECTRON_NO_ATTACH_CONSOLE: '1' } })
      const result = await runPlan(plan)
      assert.equal(result.code, 0, result.log)
      const received = JSON.parse(await readFile(resultFile, 'utf8'))
      assert.equal(received.support, path.join(resources, 'runtime'))
      assert.equal(received.runtimeDir, arity === 2 ? runtimeDir : null)
      assert.equal(received.tty, false)
      assert(received.args.includes(`file:${archive}`))
      assert.deepEqual(received.args.slice(-2), ['--store-dir', storeDir])
    }
    console.log('PASS Windows console-free GUI bridge: both CLI signatures, paths, archive and store arguments')
    await rm(dir, { recursive: true, force: true }); app.exit(0)
  } catch (error) { console.error(error); if (dir) await rm(dir, { recursive: true, force: true }); app.exit(1) }
})
