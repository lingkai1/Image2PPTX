import { describe, expect, it } from 'vitest'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { satisfies } from 'semver'
import { syncSkills } from '../scripts/sync-skills.mjs'
import { BUNDLE_PACKAGE_NAME, HOST_SETTINGS_NS } from '../src/client/controller.ts'
import { GENERATE_IMAGE_TOOL_NAME } from '../src/image-tool.ts'
import { inject as hostInject, name as hostName } from '../src/index.ts'
import { SKILL_NAME } from '../src/skill-provider.ts'

const PKG_DIR = resolve(import.meta.dirname, '..')
const REPO_SKILLS_DIR = existsSync(resolve(PKG_DIR, '../../skills'))
  ? resolve(PKG_DIR, '../../skills')
  : resolve(PKG_DIR, 'assets/vendor-skills')

// Exact DSH naming contracts
const PACKAGE_NAME_RE = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/
const SKILL_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function walkRelativeFiles(rootDir: string, currentDir = rootDir, out: string[] = []): string[] {
  for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
    const abs = join(currentDir, entry.name)
    if (entry.isDirectory()) {
      walkRelativeFiles(rootDir, abs, out)
    } else if (entry.isFile()) {
      out.push(abs.slice(rootDir.length + 1).replaceAll('\\', '/'))
    }
  }
  return out
}

function hasPythonPptx(): boolean {
  const probe = spawnSync('python3', ['-c', 'import pptx'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  return probe.status === 0
}

function ensureBuiltHostArtifacts(): void {
  const libIndex = join(PKG_DIR, 'lib/index.js')
  const syncedSvgScript = join(
    PKG_DIR,
    'assets/vendor-skills/svg2pptx/scripts/svg_to_editable_pptx.py',
  )
  if (!existsSync(libIndex) || !existsSync(syncedSvgScript)) {
    execFileSync(process.execPath, [join(PKG_DIR, 'scripts/build.mjs')], {
      cwd: PKG_DIR,
      stdio: 'pipe',
    })
  }
}

function parseCordisPatchEntries(rawYaml: string): Array<{ id: string; name: string }> {
  const lines = rawYaml
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/#.*$/, '').trimEnd())
    .filter((line) => line.trim().length > 0)

  expect(lines[0]?.trim()).toBe('- insert:')

  const entries: Array<{ id: string; name: string }> = []
  let current: Partial<{ id: string; name: string }> | undefined
  for (const line of lines.slice(1)) {
    const idMatch = /^\s+-\s+id:\s*(\S+)\s*$/.exec(line)
    if (idMatch) {
      if (current?.id && current?.name) {
        entries.push({ id: current.id, name: current.name })
      }
      current = { id: idMatch[1] }
      continue
    }
    const nameMatch = /^\s+name:\s*(\S+)\s*$/.exec(line)
    if (nameMatch && current) {
      current.name = nameMatch[1]
    }
  }
  if (current?.id && current?.name) {
    entries.push({ id: current.id, name: current.name })
  }
  return entries
}

function verifyVendorSkillScripts(
  vendorDir: string,
  workDir: string,
  options: { preventBytecode?: boolean } = {},
): void {
  const syncedFiles = walkRelativeFiles(vendorDir)
  expect(syncedFiles).toContain('slide-imagegen/SKILL.md')
  expect(syncedFiles).toContain('slide-imagegen/references/prompting.md')
  expect(syncedFiles).toContain('slide-imagegen/references/sample-prompts.md')
  expect(syncedFiles).toContain('hw-style-imagegen/scripts/compose_prompt.py')
  expect(syncedFiles).toContain('pptx-ready-svg/scripts/validate_pptx_svg.py')
  expect(syncedFiles).toContain('pptx-ready-svg/references/minimal-valid.svg')
  expect(syncedFiles).toContain('svg2pptx/scripts/svg_to_editable_pptx.py')
  expect(syncedFiles).toContain('svg2pptx/vendor/ppt_master_native/LICENSE')
  expect(syncedFiles).toContain('svg2pptx/vendor/ppt_master_native/UPSTREAM.md')
  expect(syncedFiles.some((file) => file.includes('__pycache__') || file.endsWith('.pyc'))).toBe(
    false,
  )

  for (const rel of syncedFiles) {
    if (rel.endsWith('.py') || rel.endsWith('.md')) {
      const text = readFileSync(join(vendorDir, rel), 'utf8')
      expect(text, `${rel} must not reference ../../skills/`).not.toContain('../../skills/')
    }
  }

  const pyEnv = options.preventBytecode
    ? { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }
    : process.env

  mkdirSync(workDir, { recursive: true })
  const slideJsonPath = join(workDir, 'slide.json')
  const promptTxtPath = join(workDir, 'prompt.txt')
  const slidePayload = {
    slide_type: 'product-architecture',
    title: 'DSH PPTX Craft 统一工作流',
    subtitle: '基于 Seedream 5.5 与原生 DrawingML 的单页架构',
    sections: [
      { heading: '视觉生成层', items: ['compose_prompt.py', 'pptx_craft_generate_image'] },
      { heading: '语义转换层', items: ['validate_pptx_svg.py --strict', 'svg_to_editable_pptx.py'] },
    ],
    conclusion: '全流程无 API Key 降级可用',
  }
  writeFileSync(slideJsonPath, JSON.stringify(slidePayload, null, 2), 'utf8')

  const composeScript = join(vendorDir, 'hw-style-imagegen/scripts/compose_prompt.py')
  execFileSync('python3', [composeScript, '--input', slideJsonPath, '--output', promptTxtPath], {
    cwd: workDir,
    env: pyEnv,
    encoding: 'utf8',
    stdio: 'pipe',
  })
  const compiledPrompt = readFileSync(promptTxtPath, 'utf8')
  expect(compiledPrompt).toContain('#C7000B')
  expect(compiledPrompt).toContain(slidePayload.title)
  expect(compiledPrompt).toContain('at most three ImageGen calls')

  const validatorScript = join(vendorDir, 'pptx-ready-svg/scripts/validate_pptx_svg.py')
  const minimalSvg = join(vendorDir, 'pptx-ready-svg/references/minimal-valid.svg')
  const validatorStdout = execFileSync(
    'python3',
    [validatorScript, minimalSvg, '--strict', '--json'],
    {
      cwd: workDir,
      env: pyEnv,
      encoding: 'utf8',
      stdio: 'pipe',
    },
  )
  const findings = JSON.parse(validatorStdout) as Array<{ level: string; code: string }>
  expect(findings.filter((f) => f.level === 'ERROR' || f.level === 'WARNING')).toEqual([])
  expect(findings.some((f) => f.level === 'INFO' && f.code === 'summary')).toBe(true)

  if (hasPythonPptx()) {
    const converterScript = join(vendorDir, 'svg2pptx/scripts/svg_to_editable_pptx.py')
    const outPptxPath = join(workDir, 'minimal-valid.pptx')
    const tracePath = `${outPptxPath}.trace.json`
    const convertStdout = execFileSync(
      'python3',
      [converterScript, minimalSvg, '-o', outPptxPath],
      {
        cwd: workDir,
        env: pyEnv,
        encoding: 'utf8',
        stdio: 'pipe',
      },
    )
    expect(convertStdout).toContain('skipped 0')
    expect(convertStdout).toContain('[OK] Native editable PPTX')
    expect(existsSync(outPptxPath)).toBe(true)
    expect(existsSync(tracePath)).toBe(true)

    const trace = JSON.parse(readFileSync(tracePath, 'utf8')) as {
      slides: Array<{ summary: { converted: number; skipped: number } }>
    }
    expect(trace.slides).toHaveLength(1)
    expect(trace.slides[0].summary.skipped).toBe(0)
    expect(trace.slides[0].summary.converted).toBeGreaterThan(0)

    execFileSync(
      'python3',
      [
        '-c',
        [
          'import sys, zipfile',
          'with zipfile.ZipFile(sys.argv[1]) as z:',
          '    assert z.testzip() is None, "corrupt zip entry"',
          '    names = set(z.namelist())',
          '    assert "ppt/presentation.xml" in names',
          '    assert "ppt/slides/slide1.xml" in names',
        ].join('\n'),
        outPptxPath,
      ],
      { cwd: workDir, env: pyEnv, stdio: 'pipe' },
    )
  }
}

describe('DSH naming, manifest, and bundle compatibility', () => {
  it.each([
    ['0.2.1-rc.5', false],
    ['0.2.2-rc.0', true],
    ['0.2.2-rc.5', true],
    ['0.3.0-rc.5', true],
    ['0.4.0-alpha.3', false],
    ['0.4.0-rc.1', true],
    ['0.4.0', true],
    ['0.5.0-rc.1', false],
    ['0.5.0', false],
  ] as const)('checks the plugin and peer ranges against DSH %s', (version, supported) => {
    const pkg = JSON.parse(readFileSync(join(PKG_DIR, 'package.json'), 'utf8'))
    // DSH includes prereleases in its engine check. npm uses standard semver for peers.
    expect(satisfies(version, pkg.engines.dsh, { includePrerelease: true })).toBe(supported)
    for (const peer of ['skill', 'tools', 'fs', 'credentials', 'error']) {
      const name = `@deepseek-ai/dsh-${peer}`
      expect(pkg.peerDependencies[name], name).toBe(pkg.engines.dsh)
      expect(satisfies(version, pkg.peerDependencies[name]), name).toBe(supported)
    }
  })

  it('satisfies DSH PACKAGE_NAME, SKILL_NAME, cordis.patch.yml, and dsh.bundle.patch contracts', () => {
    const pkg = JSON.parse(readFileSync(join(PKG_DIR, 'package.json'), 'utf8'))

    expect(pkg.name).toBe('pptx_craft')
    expect(pkg.name).toMatch(PACKAGE_NAME_RE)
    expect(SKILL_NAME).toBe('pptx-craft')
    expect(SKILL_NAME).toMatch(SKILL_NAME_RE)
    expect(hostName).toBe('pptx-craft')
    expect(hostName).toMatch(SKILL_NAME_RE)
    expect(hostInject).toEqual(['skills', 'tools', 'fs'])
    expect(GENERATE_IMAGE_TOOL_NAME).toBe('pptx_craft_generate_image')
    expect(BUNDLE_PACKAGE_NAME).toBe(pkg.name)
    expect(HOST_SETTINGS_NS).toBe(SKILL_NAME)

    expect(pkg.type).toBe('module')

    // Guard against importing 0.2.3-only exports from dsh-error / dsh-credentials that break DSH 0.2.2-rc.5
    ensureBuiltHostArtifacts()
    const builtHost = readFileSync(join(PKG_DIR, 'lib/index.js'), 'utf8')
    expect(builtHost).not.toMatch(/import\s*\{[^}]*\berrorMessage\b[^}]*\}\s*from\s*["']@deepseek-ai\/dsh-error["']/)
    expect(builtHost).not.toMatch(
      /import\s*\{[^}]*\b(?:resolveCredentialRef|normalizeApiKey)\b[^}]*\}\s*from\s*["']@deepseek-ai\/dsh-credentials["']/,
    )
    expect(pkg.engines?.node).toBe('>=20')
    expect(pkg.main).toBe('./lib/index.js')
    expect(pkg.types).toBe('./lib/types/index.d.ts')
    expect(pkg.exports?.['.']).toEqual({
      types: './lib/types/index.d.ts',
      default: './lib/index.js',
    })
    expect(pkg.exports?.['./client']).toBe('./lib/client.js')
    expect(pkg.exports?.['./cordis.patch.yml']).toBe('./cordis.patch.yml')
    expect(pkg.exports?.['./locale/*.json']).toBe('./locale/*.json')
    expect(pkg.exports?.['./package.json']).toBe('./package.json')

    expect(pkg.dsh?.bundle?.patch).toBe('./cordis.patch.yml')
    expect(pkg.dsh?.client?.platform).toBe('web')
    expect(pkg.dsh?.client?.inject).toContain('@deepseek-ai/dsh-client-ui-settings')
    expect(pkg.dsh?.client?.inject).toContain('@deepseek-ai/dsh-client-ui-plugin-manager')

    const patchPath = resolve(PKG_DIR, pkg.dsh.bundle.patch)
    expect(existsSync(patchPath)).toBe(true)
    const patchEntries = parseCordisPatchEntries(readFileSync(patchPath, 'utf8'))
    expect(patchEntries).toEqual([{ id: 'pptx-craft', name: 'pptx_craft' }])
    expect(patchEntries[0].id).toBe(SKILL_NAME)
    expect(patchEntries[0].name).toBe(pkg.name)
    expect(patchEntries[0].name).not.toContain('/')

    expect(existsSync(resolve(PKG_DIR, pkg.icon))).toBe(true)
    for (const localeFile of ['locale/en.json', 'locale/zh.json']) {
      const locale = JSON.parse(readFileSync(join(PKG_DIR, localeFile), 'utf8'))
      expect(typeof locale.meta?.title).toBe('string')
      expect(locale.meta.title.length).toBeGreaterThan(0)
      expect(typeof locale.meta?.description).toBe('string')
      expect(locale.meta.description.length).toBeGreaterThan(0)
    }

    const skillMd = readFileSync(join(PKG_DIR, 'assets/pptx-craft/SKILL.md'), 'utf8')
    expect(skillMd).toMatch(/^---\r?\n[\s\S]*?name:\s*pptx-craft\r?\n[\s\S]*?---/)
  })
})

describe('Synced vendor-skills standalone Python execution', () => {
  it(
    'executes compose_prompt.py, validate_pptx_svg.py --strict, and svg_to_editable_pptx.py from an isolated synced copy without ../../skills/',
    async () => {
      const tempRoot = mkdtempSync(join(tmpdir(), 'pptx-craft-dsh-compat-'))
      try {
        const syncedVendorDir = join(tempRoot, 'vendor-skills')
        const workDir = join(tempRoot, 'work')
        await syncSkills({
          sourceSkillsDir: REPO_SKILLS_DIR,
          targetDir: syncedVendorDir,
        })
        verifyVendorSkillScripts(syncedVendorDir, workDir)
      } finally {
        rmSync(tempRoot, { recursive: true, force: true })
      }
    },
    20_000,
  )
})

describe('Built Host bundle runtime compatibility with real @deepseek-ai/*', () => {
  it(
    'verifies assets/vendor-skills/ scripts and loads lib/index.js against real @deepseek-ai/cordis, @deepseek-ai/schemastery, @deepseek-ai/dsh-tools, and @deepseek-ai/dsh-skill',
    async () => {
      ensureBuiltHostArtifacts()

      const tempWork = mkdtempSync(join(tmpdir(), 'pptx-craft-pkg-scripts-'))
      try {
        verifyVendorSkillScripts(join(PKG_DIR, 'assets/vendor-skills'), tempWork, {
          preventBytecode: true,
        })
      } finally {
        rmSync(tempWork, { recursive: true, force: true })
      }

      const probeScript = `
        import assert from 'node:assert/strict'
        import { resolve } from 'node:path'
        import { Context } from '@deepseek-ai/cordis'
        import { HarnessError } from '@deepseek-ai/dsh-error'
        import { isSkillName } from '@deepseek-ai/dsh-skill'
        import { validateJsonSchemaValue } from '@deepseek-ai/dsh-tools'
        import * as hostMod from './lib/index.js'

        assert.equal(hostMod.name, 'pptx-craft')
        assert.equal(isSkillName(hostMod.name), true)
        assert.deepEqual(hostMod.inject, ['skills', 'tools', 'fs'])
        assert.equal(typeof hostMod.Config, 'function')
        assert.equal(typeof hostMod.apply, 'function')

        // 1. Verify real @deepseek-ai/schemastery Config defaults & overrides
        const defaults = hostMod.Config({})
        assert.equal(defaults.channel.get(), 'ark-standard')
        assert.equal(defaults.standardModel.get(), 'doubao-seedream-5-5-261028')
        assert.equal(defaults.agentPlanModel.get(), 'doubao-seedream-5.5')
        assert.equal(defaults.customBaseUrl.get(), '')
        assert.equal(defaults.customModel.get(), '')

        const customCfg = hostMod.Config({
          channel: 'custom',
          customBaseUrl: 'https://seedream.example.com/v1',
          customModel: 'seedream-custom',
        })
        assert.equal(customCfg.channel.get(), 'custom')
        assert.equal(customCfg.customBaseUrl.get(), 'https://seedream.example.com/v1')
        assert.equal(customCfg.customModel.get(), 'seedream-custom')
        assert.equal(customCfg.standardModel.get(), 'doubao-seedream-5-5-261028')

        assert.throws(() => hostMod.Config({ channel: 'not-a-channel' }))

        // 2. Mount plugin in a real Cordis v4 Context WITHOUT credentials service
        const root = new Context()
        const providers = []
        const tools = []

        root.provide('skills', {
          registerProvider(factory) {
            providers.push(factory({}))
            return () => {}
          },
        })
        root.provide('tools', {
          register(tool) {
            tools.push(tool)
            return () => {}
          },
        })
        root.provide('fs', {
          async resolve(p) {
            return { displayPath: p, processPath: p }
          },
          processPath(target) {
            return target.processPath
          },
          async stat() {
            return undefined
          },
          async readText() {
            return 'Huawei-style enterprise architecture slide prompt'
          },
        })

        const fiber = root.plugin(hostMod, {})
        await fiber

        assert.equal(providers.length, 1, 'plugin should activate without credentials service')
        assert.equal(tools.length, 1)
        assert.equal(tools[0].name, 'pptx_craft_generate_image')

        const candidates = await providers[0].list({})
        assert.deepEqual(
          candidates.map((c) => c.name),
          ['pptx-craft', 'slide-imagegen', 'hw-style-imagegen', 'pptx-ready-svg', 'svg2pptx'],
        )
        assert.deepEqual(
          candidates.filter((c) => c.invocation.userInvocable).map((c) => c.name),
          ['pptx-craft'],
        )
        assert.equal(candidates[0].resourceBase.kind, 'directory')
        assert.equal(candidates[0].resourceBase.path, resolve(process.cwd(), 'assets'))

        const loadedSkill = await providers[0].get(candidates[0])
        assert.ok(loadedSkill.content.includes('slide-imagegen'))
        assert.ok(loadedSkill.content.includes('hw-style-imagegen'))
        assert.ok(loadedSkill.content.includes('pptx-ready-svg'))
        assert.ok(loadedSkill.content.includes('svg2pptx'))
        const loadedSvg2Pptx = await providers[0].get(candidates[4])
        assert.ok(loadedSvg2Pptx.content.includes('scripts/svg_to_editable_pptx.py'))

        // 3. Validate compiled tool parameter & output schemas via real @deepseek-ai/dsh-tools
        assert.deepEqual(
          validateJsonSchemaValue(
            tools[0].parameters,
            { promptFilePath: 'prompt.txt', outputPath: 'slide.png' },
            'args',
          ),
          [],
        )
        assert.ok(
          validateJsonSchemaValue(
            tools[0].parameters,
            { promptFilePath: 123, outputPath: 'slide.png' },
            'args',
          ).length > 0,
        )
        assert.deepEqual(
          validateJsonSchemaValue(
            tools[0].output.schema,
            {
              outputPath: 'slide.png',
              width: 2048,
              height: 1152,
              channel: 'ark-standard',
              model: 'doubao-seedream-5-5-261028',
            },
            'value',
          ),
          [],
        )
        assert.ok(
          validateJsonSchemaValue(
            tools[0].output.schema,
            {
              outputPath: 'slide.png',
              width: 2048,
              height: 1152,
              channel: 'bad-channel',
              model: 'doubao-seedream-5-5-261028',
            },
            'value',
          ).length > 0,
        )

        // 4. Verify missing-key error handling without credentials service or env vars
        await assert.rejects(
          () =>
            tools[0].execute(
              { promptFilePath: 'prompt.txt', outputPath: 'slide.png' },
              { signal: new AbortController().signal },
            ),
          (err) =>
            err instanceof HarnessError &&
            err.code === 'MISSING_API_KEY' &&
            err.message.includes('ARK_API_KEY') &&
            err.message.includes('继续'),
        )

        await fiber.dispose()
      `

      const childEnv = { ...process.env }
      delete childEnv.ARK_API_KEY
      delete childEnv.ARK_AGENT_API_KEY
      delete childEnv.PPTX_CRAFT_API_KEY

      execFileSync(process.execPath, ['--input-type=module', '-e', probeScript], {
        cwd: PKG_DIR,
        env: childEnv,
        stdio: 'pipe',
      })
    },
    20_000,
  )
})
