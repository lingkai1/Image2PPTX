import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Context } from '@deepseek-ai/cordis'
import {
  BUNDLED_SKILL_RANK,
  type SkillCandidate,
  type SkillDefinition,
  type SkillLookupOptions,
  type SkillProvider,
} from '@deepseek-ai/dsh-skill'

export const SKILL_NAME = 'pptx-craft'
export const SUB_SKILL_NAMES = [
  'slide-imagegen',
  'hw-style-imagegen',
  'pptx-ready-svg',
  'svg2pptx',
] as const
export type SubSkillName = (typeof SUB_SKILL_NAMES)[number]

const DSH_SLIDE_IMAGEGEN_OVERRIDE = `> **DSH Host Override:** Ignore the Codex / \`openai-compatible-imagegen\` bullets in Runtime Dispatch below. In DSH, author UTF-8 \`prompt.txt\` directly using the labeled schema below and generate or revise images exclusively via the \`pptx_craft_generate_image\` tool (\`promptFilePath\`, \`outputPath\`, optional \`referenceImagePath\`, default \`size: "2048x1152"\`).\n\n`

const DSH_HW_IMAGEGEN_OVERRIDE = `> **DSH Host Override:** Ignore the Runtime Dispatch section below (\`imagegen\` / \`openai-compatible-imagegen\`). In DSH, generate and revise images exclusively via the \`pptx_craft_generate_image\` tool (\`promptFilePath\`, \`outputPath\`, optional \`referenceImagePath\`, default \`size: "2048x1152"\`), and run \`scripts/compose_prompt.py\` with the Python executable resolved by \`pptx-craft\` (\`load_workspace_dependencies\` if available, else Python 3.10+).\n\n`

function contentPrefixForSubSkill(subName: SubSkillName): string | undefined {
  if (subName === 'slide-imagegen') {
    return DSH_SLIDE_IMAGEGEN_OVERRIDE
  }
  if (subName === 'hw-style-imagegen') {
    return DSH_HW_IMAGEGEN_OVERRIDE
  }
  return undefined
}

interface ParsedSkillMarkdown {
  readonly description: string
  readonly content: string
}

interface SkillEntrySpec {
  readonly name: string
  readonly skillFilePath: string
  readonly resourceBaseDir: string
  readonly invocation: { readonly modelInvocable: boolean; readonly userInvocable: boolean }
  readonly contentPrefix?: string
}

function resolveDefaultAssetRoot(): string {
  const currentDir = dirname(fileURLToPath(import.meta.url))
  const candidates = [
    resolve(currentDir, '..', 'assets'),
    resolve(currentDir, '../..', 'assets'),
  ]
  for (const candidate of candidates) {
    if (existsSync(join(candidate, SKILL_NAME, 'SKILL.md'))) {
      return candidate
    }
  }
  return candidates[0]
}

function unquoteYamlScalar(raw: string): string {
  const trimmed = raw.trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

function parseSkillMarkdown(raw: string, skillFilePath: string): ParsedSkillMarkdown {
  const normalized = raw.replace(/\r\n/g, '\n')
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(normalized)
  if (!match) {
    throw new Error(`Missing YAML frontmatter in skill file: ${skillFilePath}`)
  }

  const [, frontmatter, body] = match
  let description = ''
  for (const line of frontmatter.split('\n')) {
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line)
    if (!kv) {
      continue
    }
    const [, key, value] = kv
    if (key === 'description') {
      description = unquoteYamlScalar(value)
    }
  }

  if (!description) {
    throw new Error(`Missing description in skill frontmatter: ${skillFilePath}`)
  }

  return {
    description,
    content: body.replace(/^\n+/, ''),
  }
}

function buildEntrySpecs(resolvedAssetRoot: string): readonly SkillEntrySpec[] {
  const specs: SkillEntrySpec[] = [
    {
      name: SKILL_NAME,
      skillFilePath: join(resolvedAssetRoot, SKILL_NAME, 'SKILL.md'),
      resourceBaseDir: resolvedAssetRoot,
      invocation: { modelInvocable: true, userInvocable: true },
    },
  ]

  for (const subName of SUB_SKILL_NAMES) {
    const subDir = join(resolvedAssetRoot, 'vendor-skills', subName)
    const subSkillPath = join(subDir, 'SKILL.md')
    if (existsSync(subSkillPath)) {
      specs.push({
        name: subName,
        skillFilePath: subSkillPath,
        resourceBaseDir: subDir,
        invocation: { modelInvocable: true, userInvocable: false },
        contentPrefix: contentPrefixForSubSkill(subName),
      })
    }
  }

  return specs
}

export function registerPptxCraftSkill(ctx: Context, assetRoot?: string): void {
  const resolvedAssetRoot = resolve(assetRoot ?? resolveDefaultAssetRoot())

  const loadParsed = async (spec: SkillEntrySpec, signal?: AbortSignal): Promise<ParsedSkillMarkdown> => {
    signal?.throwIfAborted()
    const raw = await readFile(spec.skillFilePath, 'utf8')
    signal?.throwIfAborted()
    const parsed = parseSkillMarkdown(raw, spec.skillFilePath)
    return {
      description: parsed.description,
      content: spec.contentPrefix ? `${spec.contentPrefix}${parsed.content}` : parsed.content,
    }
  }

  const provider: SkillProvider = {
    name: SKILL_NAME,
    async list(options?: SkillLookupOptions): Promise<readonly SkillCandidate[]> {
      const specs = buildEntrySpecs(resolvedAssetRoot)
      const candidates: SkillCandidate[] = []
      for (const spec of specs) {
        const parsed = await loadParsed(spec, options?.signal)
        candidates.push({
          name: spec.name,
          description: parsed.description,
          source: 'bundled',
          provider: SKILL_NAME,
          rank: BUNDLED_SKILL_RANK,
          invocation: spec.invocation,
          resourceBase: { kind: 'directory', path: spec.resourceBaseDir },
          path: spec.skillFilePath,
          locator: spec.skillFilePath,
        })
      }
      return candidates
    },
    async get(
      candidate: SkillCandidate,
      options?: SkillLookupOptions,
    ): Promise<SkillDefinition | undefined> {
      const spec = buildEntrySpecs(resolvedAssetRoot).find((entry) => entry.name === candidate.name)
      if (!spec) {
        return undefined
      }
      const parsed = await loadParsed(spec, options?.signal)
      return {
        name: spec.name,
        description: parsed.description,
        source: 'bundled',
        provider: SKILL_NAME,
        invocation: spec.invocation,
        resourceBase: { kind: 'directory', path: spec.resourceBaseDir },
        path: spec.skillFilePath,
        content: parsed.content,
      }
    },
  }

  ctx.skills.registerProvider(() => provider)
}
