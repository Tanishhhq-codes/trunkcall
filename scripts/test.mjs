/** Runs the tests from the folder's true path. VS Code can open it as "c:\" in lower case, and Vitest then loads twice and finds no tests. The plugin's own test runs with "claude plugin test plugin". */
import { spawnSync } from 'node:child_process'
import { realpathSync } from 'node:fs'

const cwd = realpathSync.native('.')
process.exit(spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', '--exclude', 'plugin/**', ...process.argv.slice(2)], { cwd, stdio: 'inherit' }).status ?? 1)
