import { randomBytes } from 'node:crypto'
import { link, mkdir, rename, unlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { credentialRef, type CredentialProvider } from '@deepseek-ai/dsh-credentials'
import { FsError, type FsTarget } from '@deepseek-ai/dsh-fs'
import { defineTool, ToolArgsError } from '@deepseek-ai/dsh-tools'
import { resolveChannelEndpoint, type ResolvedChannelEndpoint } from './config.ts'
import { PptxCraftError } from './errors.ts'
import { detectImageMime, requestSeedreamImage, type SeedreamReferenceImage } from './seedream.ts'
import {
  DEFAULT_IMAGE_SIZE,
  MAX_REFERENCE_IMAGE_BYTES,
  type ChannelMode,
  type PptxCraftConfig,
} from './types.ts'

export const GENERATE_IMAGE_TOOL_NAME = 'pptx_craft_generate_image'

const CHANNELS: readonly ChannelMode[] = ['ark-standard', 'ark-agent-plan', 'custom']

function outputExistsError(displayPath: string, cause?: unknown): PptxCraftError {
  return new PptxCraftError(
    `Output path already exists: ${displayPath}. Pass overwrite: true to replace it.`,
    'OUTPUT_EXISTS',
    cause !== undefined ? { cause } : undefined,
  )
}

function hasFsErrorCode(error: unknown, ...codes: readonly string[]): boolean {
  if (error instanceof FsError) {
    return codes.includes(error.code)
  }
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: unknown }).code
    return typeof code === 'string' && codes.includes(code)
  }
  return false
}

function snapshotChannelEndpoint(config: PptxCraftConfig): ResolvedChannelEndpoint {
  return resolveChannelEndpoint({
    channel: config.channel.get(),
    standardModel: config.standardModel.get(),
    agentPlanModel: config.agentPlanModel.get(),
    customBaseUrl: config.customBaseUrl.get(),
    customModel: config.customModel.get(),
  })
}

function assertValidArgs(args: {
  promptFilePath: unknown
  outputPath: unknown
  referenceImagePath?: unknown
}): void {
  const violations: string[] = []
  if (typeof args.promptFilePath !== 'string' || !args.promptFilePath.trim()) {
    violations.push('promptFilePath must be a non-empty string')
  }
  if (typeof args.outputPath !== 'string' || !args.outputPath.trim()) {
    violations.push('outputPath must be a non-empty string')
  }
  if (
    args.referenceImagePath !== undefined &&
    (typeof args.referenceImagePath !== 'string' || !args.referenceImagePath.trim())
  ) {
    violations.push('referenceImagePath must be a non-empty string when provided')
  }
  if (violations.length > 0) {
    throw new ToolArgsError(violations)
  }
}

async function sessionResolveOptions(
  ctx: Context,
  exec: { readonly agent?: unknown; readonly signal: AbortSignal },
): Promise<{ readonly cwd?: string; readonly signal: AbortSignal }> {
  const workingDirectory = (ctx as { get?: (key: string) => unknown }).get?.('workingDirectory') as
    | { ensure?: (agent: unknown, signal?: AbortSignal) => Promise<string | undefined> }
    | undefined
  const cwd =
    exec.agent !== undefined && typeof workingDirectory?.ensure === 'function'
      ? await workingDirectory.ensure(exec.agent, exec.signal)
      : undefined
  return cwd !== undefined ? { cwd, signal: exec.signal } : { signal: exec.signal }
}

async function loadReferenceImage(
  ctx: Context,
  referenceImagePath: string,
  resolveOptions: { readonly cwd?: string; readonly signal: AbortSignal },
): Promise<SeedreamReferenceImage> {
  const refTarget = await ctx.fs.resolve(referenceImagePath, resolveOptions)
  let bytes: Uint8Array
  try {
    bytes = await ctx.fs.readBytes(refTarget, resolveOptions.signal, MAX_REFERENCE_IMAGE_BYTES)
  } catch (error) {
    if (hasFsErrorCode(error, 'FS_TOO_LARGE')) {
      throw new PptxCraftError(
        `Reference image exceeds ${MAX_REFERENCE_IMAGE_BYTES} byte limit: ${refTarget.displayPath}`,
        'INVALID_REFERENCE_IMAGE',
        { cause: error },
      )
    }
    throw error
  }

  if (bytes.byteLength > MAX_REFERENCE_IMAGE_BYTES) {
    throw new PptxCraftError(
      `Reference image exceeds ${MAX_REFERENCE_IMAGE_BYTES} byte limit: ${refTarget.displayPath}`,
      'INVALID_REFERENCE_IMAGE',
    )
  }

  const mime = detectImageMime(bytes)
  if (!mime) {
    throw new PptxCraftError(
      `Reference image must be a valid PNG, JPEG, or WebP file: ${refTarget.displayPath}`,
      'INVALID_REFERENCE_IMAGE',
    )
  }

  return { bytes, mime }
}

const PRINTABLE_ASCII_RE = /^[\x21-\x7E]+$/

async function resolveCredentialValue(ctx: Context, refName: string): Promise<string | undefined> {
  const credentials = (ctx as { get?: (key: string) => unknown }).get?.('credentials') as
    | CredentialProvider
    | undefined
  if (credentials !== undefined) {
    const hit = await credentials.resolve(credentialRef(refName))
    return hit?.value
  }
  const envValue = process.env[refName]
  return envValue === undefined || envValue === '' ? undefined : envValue
}

function validateApiKey(raw: string): { ok: true; value: string } | { ok: false; reason: 'empty' | 'illegalCharacters' } {
  const value = raw.trim()
  if (!value) {
    return { ok: false, reason: 'empty' }
  }
  if (!PRINTABLE_ASCII_RE.test(value)) {
    return { ok: false, reason: 'illegalCharacters' }
  }
  return { ok: true, value }
}

async function resolveValidatedApiKey(
  ctx: Context,
  channel: ChannelMode,
  credentialRefName: string,
): Promise<string> {
  const rawApiKey = await resolveCredentialValue(ctx, credentialRefName)
  if (rawApiKey === undefined) {
    throw new PptxCraftError(
      `Missing API key for channel "${channel}" (credential "${credentialRefName}"). Please open Plugin Manager → pptx_craft, configure your API key for "${channel}", and reply "继续" to continue.`,
      'MISSING_API_KEY',
    )
  }

  const normalized = validateApiKey(rawApiKey)
  if (!normalized.ok) {
    const detail =
      normalized.reason === 'empty'
        ? 'is empty or whitespace-only'
        : 'contains characters that are unsafe for HTTP headers'
    throw new PptxCraftError(
      `Configured API key for channel "${channel}" (credential "${credentialRefName}") ${detail}. Please update it in Plugin Manager → pptx_craft.`,
      'INVALID_API_KEY',
    )
  }

  return normalized.value
}

async function writeLocalPngAtomically(
  ctx: Context,
  outputTarget: FsTarget,
  pngBytes: Uint8Array,
  overwrite: boolean,
  signal: AbortSignal,
): Promise<void> {
  signal.throwIfAborted()
  const localPath = ctx.fs.processPath(outputTarget)
  const hostMapper = (
    ctx.fs as { processPathFromHostPath?: (hostPath: string) => string | undefined }
  ).processPathFromHostPath
  if (typeof hostMapper === 'function') {
    const mapped = hostMapper.call(ctx.fs, localPath)
    if (mapped !== localPath) {
      throw new FsError(
        `Cannot write binary PNG to a non-local filesystem without FileSystem.writeBytes: ${outputTarget.displayPath}`,
        'FS_IO_ERROR',
      )
    }
  }

  const parentDir = dirname(localPath)
  await mkdir(parentDir, { recursive: true })
  const tempPath = join(parentDir, `.pptx-craft-${process.pid}-${randomBytes(8).toString('hex')}.tmp`)
  let tempCreated = false
  try {
    await writeFile(tempPath, pngBytes, { flag: 'wx', signal })
    tempCreated = true
    if (overwrite) {
      await rename(tempPath, localPath)
      tempCreated = false
    } else {
      try {
        await link(tempPath, localPath)
      } catch (error) {
        if (hasFsErrorCode(error, 'EEXIST')) {
          throw outputExistsError(outputTarget.displayPath, error)
        }
        throw error
      }
      await unlink(tempPath)
      tempCreated = false
    }
  } finally {
    if (tempCreated) {
      await unlink(tempPath).catch(() => undefined)
    }
  }
}

async function writeOutputPng(
  ctx: Context,
  outputTarget: FsTarget,
  pngBytes: Uint8Array,
  overwrite: boolean,
  signal: AbortSignal,
): Promise<void> {
  if (typeof ctx.fs.writeBytes === 'function') {
    const writeIntent = overwrite ? undefined : ({ kind: 'createIfAbsent' } as const)
    try {
      await ctx.fs.writeBytes(outputTarget, pngBytes, writeIntent, signal)
      return
    } catch (error) {
      if (!overwrite && hasFsErrorCode(error, 'FS_NOT_OBSERVED', 'FS_ALREADY_EXISTS')) {
        throw outputExistsError(outputTarget.displayPath, error)
      }
      throw error
    }
  }

  await writeLocalPngAtomically(ctx, outputTarget, pngBytes, overwrite, signal)
}

/** Register the `pptx_craft_generate_image` Host tool on `ctx.tools`. */
export function registerGenerateImageTool(
  ctx: Context,
  config: PptxCraftConfig,
  deps?: { fetchImpl?: typeof fetch },
): void {
  const tool = defineTool({
    name: GENERATE_IMAGE_TOOL_NAME,
    description:
      'Generate a 16:9 slide PNG image from a UTF-8 prompt file using the configured Volcengine Ark Seedream 5.5 channel, optionally guided by a reference image, and write the PNG atomically to outputPath.',
    parameters: {
      promptFilePath: {
        type: 'string',
        required: true,
        description: 'Workspace path to the UTF-8 prompt file (e.g., generated by compose_prompt.py).',
      },
      outputPath: {
        type: 'string',
        required: true,
        description: 'Workspace destination path for the generated PNG file.',
      },
      referenceImagePath: {
        type: 'string',
        description: 'Optional workspace path to a PNG, JPEG, or WebP reference image (max 15 MiB) for revision.',
      },
      size: {
        type: 'string',
        default: DEFAULT_IMAGE_SIZE,
        description: `Optional image dimensions (default "${DEFAULT_IMAGE_SIZE}").`,
      },
      overwrite: {
        type: 'boolean',
        default: false,
        description: 'Set true to replace an existing file at outputPath (default false).',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          outputPath: { type: 'string', required: true },
          width: { type: 'integer', required: true },
          height: { type: 'integer', required: true },
          channel: { type: 'string', enum: CHANNELS, required: true },
          model: { type: 'string', required: true },
        },
      },
      render(_args, value) {
        return [
          {
            type: 'text',
            text: `Generated ${value.width}x${value.height} PNG at ${value.outputPath} (channel: ${value.channel}, model: ${value.model}).`,
          },
        ]
      },
    },
    async execute(args, exec) {
      exec.signal?.throwIfAborted()
      assertValidArgs(args)

      const endpoint = snapshotChannelEndpoint(config)
      const resolveOptions = await sessionResolveOptions(ctx, exec)

      const [promptTarget, outputTarget] = await Promise.all([
        ctx.fs.resolve(args.promptFilePath, resolveOptions),
        ctx.fs.resolve(args.outputPath, resolveOptions),
      ])

      const existingOutput = await ctx.fs.stat(outputTarget, exec.signal)
      if (existingOutput !== undefined && existingOutput.type !== 'file') {
        throw new FsError(`Output path is not a regular file: ${outputTarget.displayPath}`, 'FS_NOT_REGULAR_FILE')
      }
      if (existingOutput !== undefined && args.overwrite !== true) {
        throw outputExistsError(outputTarget.displayPath)
      }

      const rawPrompt = await ctx.fs.readText(promptTarget, exec.signal)
      const prompt = rawPrompt.trim()
      if (!prompt) {
        throw new ToolArgsError([`Prompt file is empty: ${promptTarget.displayPath}`])
      }

      const referenceImage =
        args.referenceImagePath !== undefined
          ? await loadReferenceImage(ctx, args.referenceImagePath, resolveOptions)
          : undefined

      const apiKey = await resolveValidatedApiKey(ctx, endpoint.channel, endpoint.credentialRef)

      const result = await requestSeedreamImage({
        endpointUrl: endpoint.url,
        model: endpoint.model,
        apiKey,
        prompt,
        size: args.size,
        referenceImage,
        signal: exec.signal,
        fetchImpl: deps?.fetchImpl,
      })

      await writeOutputPng(ctx, outputTarget, result.pngBytes, args.overwrite === true, exec.signal)

      return {
        outputPath: ctx.fs.processPath(outputTarget),
        width: result.width,
        height: result.height,
        channel: endpoint.channel,
        model: endpoint.model,
      }
    },
  })

  ctx.tools.register(tool)
}
