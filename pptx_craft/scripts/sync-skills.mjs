#!/usr/bin/env node
/**
 * Sync required scripts, reference guides, and vendored PPT Master native files
 * from ../../skills/ into packages/pptx_craft/assets/vendor-skills/.
 */

import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises'
import { realpathSync } from 'node:fs'
import { dirname, join, posix, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const FILE_ASSETS = [
  'slide-imagegen/SKILL.md',
  'slide-imagegen/references/prompting.md',
  'slide-imagegen/references/sample-prompts.md',
  'hw-style-imagegen/SKILL.md',
  'hw-style-imagegen/references/style-guide.md',
  'hw-style-imagegen/scripts/compose_prompt.py',
  'pptx-ready-svg/SKILL.md',
  'pptx-ready-svg/references/svg-authoring-contract.md',
  'pptx-ready-svg/references/minimal-valid.svg',
  'pptx-ready-svg/scripts/validate_pptx_svg.py',
  'svg2pptx/SKILL.md',
  'svg2pptx/scripts/svg_to_editable_pptx.py',
]

const DIR_ASSETS = ['svg2pptx/vendor/ppt_master_native']

const IGNORED_BASENAMES = new Set(['__pycache__', '.DS_Store'])

/**
 * @param {string} srcPath
 * @returns {boolean}
 */
function shouldCopyEntry(srcPath) {
  const base = srcPath.split(/[/\\]/).pop() ?? ''
  if (IGNORED_BASENAMES.has(base)) {
    return false
  }
  if (base.endsWith('.pyc') || base.endsWith('.pyo')) {
    return false
  }
  return true
}

/**
 * @param {string} rootDir
 * @param {string} currentDir
 * @param {string[]} out
 */
async function collectRelativeFiles(rootDir, currentDir, out) {
  const entries = await readdir(currentDir, { withFileTypes: true })
  entries.sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    const abs = join(currentDir, entry.name)
    if (entry.isDirectory()) {
      await collectRelativeFiles(rootDir, abs, out)
    } else if (entry.isFile()) {
      const rel = relative(rootDir, abs).split(/[/\\]/).join(posix.sep)
      out.push(rel)
    }
  }
}

/**
 * Sync required assets from the source skills directory into the plugin bundle's
 * gitignored vendor-skills directory.
 *
 * @param {{ sourceSkillsDir?: string; targetDir?: string }} [options]
 * @returns {Promise<string[]>} Relative POSIX paths of all copied files.
 */
export async function syncSkills(options = {}) {
  const scriptDir = dirname(fileURLToPath(import.meta.url))
  const packageDir = resolve(scriptDir, '..')
  const targetDir = resolve(
    options.targetDir ?? resolve(packageDir, 'assets/vendor-skills'),
  )
  const defaultExternalSkillsDir = resolve(packageDir, '../../skills')
  const defaultExternalStat = options.sourceSkillsDir
    ? undefined
    : await stat(defaultExternalSkillsDir).catch(() => undefined)
  const sourceSkillsDir = resolve(
    options.sourceSkillsDir ??
      (defaultExternalStat?.isDirectory()
        ? defaultExternalSkillsDir
        : resolve(packageDir, 'assets/vendor-skills')),
  )

  const srcStat = await stat(sourceSkillsDir).catch(() => undefined)
  if (!srcStat?.isDirectory()) {
    throw new Error(`Source skills directory does not exist: ${sourceSkillsDir}`)
  }

  for (const rel of FILE_ASSETS) {
    const srcFile = join(sourceSkillsDir, rel)
    const info = await stat(srcFile).catch(() => undefined)
    if (!info?.isFile()) {
      throw new Error(`Required skill asset file not found: ${srcFile}`)
    }
  }

  for (const rel of DIR_ASSETS) {
    const srcSubdir = join(sourceSkillsDir, rel)
    const info = await stat(srcSubdir).catch(() => undefined)
    if (!info?.isDirectory()) {
      throw new Error(`Required skill asset directory not found: ${srcSubdir}`)
    }
  }

  if (sourceSkillsDir !== targetDir) {
    await rm(targetDir, { recursive: true, force: true })
    await mkdir(targetDir, { recursive: true })

    for (const rel of FILE_ASSETS) {
      const srcFile = join(sourceSkillsDir, rel)
      const dstFile = join(targetDir, rel)
      await mkdir(dirname(dstFile), { recursive: true })
      await cp(srcFile, dstFile)
    }

    for (const rel of DIR_ASSETS) {
      const srcSubdir = join(sourceSkillsDir, rel)
      const dstSubdir = join(targetDir, rel)
      await cp(srcSubdir, dstSubdir, {
        recursive: true,
        filter: (src) => shouldCopyEntry(src),
      })
    }
  }

  /** @type {string[]} */
  const copied = []
  await collectRelativeFiles(targetDir, targetDir, copied)
  copied.sort()
  return copied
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
  syncSkills()
    .then((copied) => {
      console.log(`Synced ${copied.length} vendor skill asset file(s).`)
    })
    .catch((err) => {
      console.error(err instanceof Error ? err.message : String(err))
      process.exitCode = 1
    })
}
