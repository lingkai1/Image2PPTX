import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { syncSkills } from '../scripts/sync-skills.mjs'
import { registerPptxCraftSkill, SKILL_NAME, SUB_SKILL_NAMES } from '../src/skill-provider.ts'

const SOURCE_SKILLS_DIR = existsSync(resolve(import.meta.dirname, '../../../skills'))
  ? resolve(import.meta.dirname, '../../../skills')
  : resolve(import.meta.dirname, '../assets/vendor-skills')

describe('syncSkills', () => {
  it('copies required assets and SKILL.md files from all four source skills including vendored converter license', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'pptx-craft-sync-'))
    try {
      const copied = await syncSkills({
        sourceSkillsDir: SOURCE_SKILLS_DIR,
        targetDir: tempDir,
      })
      expect(copied.length).toBeGreaterThan(10)
      for (const rel of [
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
        'svg2pptx/vendor/ppt_master_native/LICENSE',
        'svg2pptx/vendor/ppt_master_native/UPSTREAM.md',
        'svg2pptx/vendor/ppt_master_native/svg_to_pptx/pptx_builder.py',
      ]) {
        expect(existsSync(join(tempDir, rel)), `missing ${rel}`).toBe(true)
      }
      expect(existsSync(join(tempDir, 'svg2pptx/vendor/ppt_master_native/__pycache__'))).toBe(false)
    } finally {
      await rm(tempDir, { recursive: true, force: true })
    }
  })
})

describe('registerPptxCraftSkill', () => {
  it('exposes pptx-craft to users and registers the four synced source skills as hidden model-only sub-skills', async () => {
    const tempAssets = await mkdtemp(join(tmpdir(), 'pptx-craft-assets-'))
    try {
      await mkdir(join(tempAssets, 'pptx-craft'), { recursive: true })
      await cp(
        resolve(import.meta.dirname, '../assets/pptx-craft/SKILL.md'),
        join(tempAssets, 'pptx-craft/SKILL.md'),
      )
      await syncSkills({
        sourceSkillsDir: SOURCE_SKILLS_DIR,
        targetDir: join(tempAssets, 'vendor-skills'),
      })

      let provider: any
      const ctx = {
        skills: {
          registerProvider(factory: (control: unknown) => unknown) {
            provider = factory({})
            return () => {}
          },
        },
      } as any

      registerPptxCraftSkill(ctx, tempAssets)
      const candidates = await provider.list({})
      expect(candidates.map((c: any) => c.name)).toEqual([SKILL_NAME, ...SUB_SKILL_NAMES])

      // Only pptx-craft is userInvocable (appears in '/' menu)
      const userVisible = candidates.filter((c: any) => c.invocation.userInvocable)
      expect(userVisible.map((c: any) => c.name)).toEqual(['pptx-craft'])

      // All three sub-skills are hidden from '/' menu but model-invocable with their own resourceBase
      for (const subName of SUB_SKILL_NAMES) {
        const sub = candidates.find((c: any) => c.name === subName)
        expect(sub.invocation).toEqual({ modelInvocable: true, userInvocable: false })
        expect(sub.resourceBase).toEqual({
          kind: 'directory',
          path: join(tempAssets, 'vendor-skills', subName),
        })
      }

      const mainLoaded = await provider.get(candidates[0])
      expect(mainLoaded.content).toContain('slide-imagegen')
      expect(mainLoaded.content).toContain('hw-style-imagegen')
      expect(mainLoaded.content).toContain('pptx-ready-svg')
      expect(mainLoaded.content).toContain('svg2pptx')
      expect(mainLoaded.content).toContain('pptx_craft_generate_image')
      expect(mainLoaded.content).toContain('load_workspace_dependencies')
      expect(mainLoaded.content).toContain('document_render')

      // slide-imagegen gets DSH Host Override while preserving labeled-schema prompting rules
      const slideImagegenLoaded = await provider.get(candidates.find((c: any) => c.name === 'slide-imagegen'))
      expect(slideImagegenLoaded.content).toContain('DSH Host Override')
      expect(slideImagegenLoaded.content).toContain('pptx_craft_generate_image')
      expect(slideImagegenLoaded.content).toContain('references/prompting.md')
      expect(slideImagegenLoaded.content).not.toContain('compose_prompt.py')

      // hw-style-imagegen gets DSH Host Override while preserving source rules
      const imagegenLoaded = await provider.get(candidates.find((c: any) => c.name === 'hw-style-imagegen'))
      expect(imagegenLoaded.content).toContain('DSH Host Override')
      expect(imagegenLoaded.content).toContain('pptx_craft_generate_image')
      expect(imagegenLoaded.content).toContain('scripts/compose_prompt.py')

      // pptx-ready-svg and svg2pptx load verbatim source SKILL.md
      const svgLoaded = await provider.get(candidates.find((c: any) => c.name === 'pptx-ready-svg'))
      expect(svgLoaded.content).toContain('scripts/validate_pptx_svg.py')
      expect(svgLoaded.content).not.toContain('DSH Host Override')

      const pptxLoaded = await provider.get(candidates.find((c: any) => c.name === 'svg2pptx'))
      expect(pptxLoaded.content).toContain('scripts/svg_to_editable_pptx.py')
      expect(pptxLoaded.content).not.toContain('DSH Host Override')
    } finally {
      await rm(tempAssets, { recursive: true, force: true })
    }
  })
})
