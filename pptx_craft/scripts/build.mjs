#!/usr/bin/env node
/**
 * Full build script for `pptx_craft`:
 * 1. Clean `lib/`
 * 2. Sync vendor skill assets into `assets/vendor-skills/`
 * 3. Bundle Host ESM entrypoint `lib/index.js`
 * 4. Emit TypeScript declarations into `lib/types/`
 * 5. Bundle browser Client lazy-CJS artifact `lib/client.js`
 */

import { existsSync, realpathSync } from 'node:fs'
import { copyFile, mkdir, rm } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'
import ts from 'typescript'
import { buildClientBundle } from './build-client.mjs'
import { syncSkills } from './sync-skills.mjs'

/**
 * Emit `.d.ts` declarations for `src/**` into `lib/types/`.
 * @param {string} packageDir
 * @param {string} typesDir
 */
function emitDeclarations(packageDir, typesDir) {
  const configPath = resolve(packageDir, 'tsconfig.json')
  const configFile = ts.readConfigFile(configPath, ts.sys.readFile)
  if (configFile.error) {
    throw new Error(ts.flattenDiagnosticMessageText(configFile.error.messageText, '\n'))
  }

  const parsed = ts.parseJsonConfigFileContent(
    {
      ...configFile.config,
      compilerOptions: {
        ...configFile.config.compilerOptions,
        noEmit: false,
        declaration: true,
        emitDeclarationOnly: true,
        allowJs: false,
        rootDir: resolve(packageDir, 'src'),
        outDir: typesDir,
        typeRoots: [resolve(packageDir, 'node_modules/@types')],
      },
      include: ['src/**/*.ts', 'src/**/*.tsx', 'src/**/*.d.ts'],
    },
    ts.sys,
    packageDir,
  )

  const program = ts.createProgram(parsed.fileNames, parsed.options)
  const emitResult = program.emit()
  const diagnostics = ts.getPreEmitDiagnostics(program).concat(emitResult.diagnostics)
  if (diagnostics.length > 0 || emitResult.emitSkipped) {
    const formatted = ts.formatDiagnostics(diagnostics, {
      getCanonicalFileName: (f) => f,
      getCurrentDirectory: () => packageDir,
      getNewLine: () => '\n',
    })
    throw new Error(`TypeScript declaration emit failed:\n${formatted}`)
  }

  if (!existsSync(resolve(typesDir, 'index.d.ts'))) {
    throw new Error(`Missing expected declaration entrypoint: ${resolve(typesDir, 'index.d.ts')}`)
  }
}

/**
 * Bundle `src/index.ts` as a Node ESM Host plugin at `lib/index.js`.
 * @param {string} packageDir
 * @param {string} libDir
 * @returns {Promise<string>}
 */
async function buildHostBundle(packageDir, libDir) {
  const indexPath = resolve(libDir, 'index.js')
  await esbuild.build({
    entryPoints: [resolve(packageDir, 'src/index.ts')],
    outfile: indexPath,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    external: ['@deepseek-ai/*', 'node:*'],
  })
  return indexPath
}

/**
 * Build the complete `pptx_craft` DSH plugin bundle.
 *
 * @param {{ packageDir?: string; sourceSkillsDir?: string }} [options]
 * @returns {Promise<{ indexPath: string; typesDir: string; clientPath: string; syncedFiles: string[] }>}
 */
export async function build(options = {}) {
  const scriptDir = dirname(fileURLToPath(import.meta.url))
  const packageDir = resolve(options.packageDir ?? resolve(scriptDir, '..'))
  const libDir = resolve(packageDir, 'lib')
  const typesDir = resolve(libDir, 'types')

  await rm(libDir, { recursive: true, force: true })
  await mkdir(libDir, { recursive: true })

  // npm only packs files under the plugin directory. Keep the root notices canonical.
  for (const name of ['LICENSE', 'NOTICE']) {
    await copyFile(resolve(packageDir, '..', name), resolve(packageDir, name))
  }

  const syncedFiles = await syncSkills({
    targetDir: resolve(packageDir, 'assets/vendor-skills'),
    ...(options.sourceSkillsDir ? { sourceSkillsDir: options.sourceSkillsDir } : {}),
  })

  const indexPath = await buildHostBundle(packageDir, libDir)
  emitDeclarations(packageDir, typesDir)
  const { clientPath } = await buildClientBundle({ packageDir })

  return { indexPath, typesDir, clientPath, syncedFiles }
}

function isDirectCliRun() {
  if (!process.argv[1]) {
    return false
  }
  try {
    return (
      realpathSync(fileURLToPath(import.meta.url)) ===
      realpathSync(resolve(process.argv[1]))
    )
  } catch {
    return false
  }
}

if (isDirectCliRun()) {
  build()
    .then(({ indexPath, clientPath, syncedFiles }) => {
      console.log(
        `Built pptx_craft (${syncedFiles.length} vendor skill asset(s), ${indexPath}, ${clientPath}).`,
      )
    })
    .catch((err) => {
      console.error(err instanceof Error ? err.message : String(err))
      process.exitCode = 1
    })
}
