import { mkdtemp, readFile, rm, writeFile as nodeWriteFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { posix as posixPath } from 'node:path'
import { FsError, type FsInfo, type FsTarget, type FsVersion, type FsWriteIntent } from '@deepseek-ai/dsh-fs'
import { ToolArgsError } from '@deepseek-ai/dsh-tools'
import { PptxCraftError } from '../src/errors.ts'
import { MAX_REFERENCE_IMAGE_BYTES, type PptxCraftConfig, type PptxCraftConfigValues } from '../src/types.ts'
import { registerGenerateImageTool } from '../src/image-tool.ts'
import * as hostPlugin from '../src/index.ts'

function makeFakePng(width = 2048, height = 1152, extraBytes: readonly number[] = [0xde, 0xad, 0xbe, 0xef]): Uint8Array {
  const buf = new Uint8Array(24 + extraBytes.length)
  buf.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0)
  buf.set([0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52], 8)
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  view.setUint32(16, width)
  view.setUint32(20, height)
  buf.set(extraBytes, 24)
  return buf
}

function makeFakeJpeg(): Uint8Array {
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])
}

function createVolatileConfig(initial: Partial<PptxCraftConfigValues> = {}) {
  const state: PptxCraftConfigValues = {
    channel: 'ark-standard',
    standardModel: 'doubao-seedream-5-5-261028',
    agentPlanModel: 'doubao-seedream-5.5',
    customBaseUrl: '',
    customModel: '',
    ...initial,
  }

  const config: PptxCraftConfig = {
    channel: { get: () => state.channel },
    standardModel: { get: () => state.standardModel },
    agentPlanModel: { get: () => state.agentPlanModel },
    customBaseUrl: { get: () => state.customBaseUrl },
    customModel: { get: () => state.customModel },
  }

  return {
    config,
    update(patch: Partial<PptxCraftConfigValues>) {
      Object.assign(state, patch)
    },
  }
}

interface RecordedWrite {
  readonly target: FsTarget
  readonly bytes: Uint8Array
  readonly expected: FsWriteIntent | undefined
}

function createMemoryFs(initialFiles: Record<string, string | Uint8Array> = {}, virtualSizes: Record<string, number> = {}) {
  const files = new Map<string, Uint8Array>()
  const readBytesCalls: Array<{ target: FsTarget; maxBytes: number }> = []
  const writeBytesCalls: RecordedWrite[] = []
  let versionCounter = 0

  const normalizeKey = (rawPath: string) => posixPath.resolve('/workspace', rawPath)

  for (const [rawPath, content] of Object.entries(initialFiles)) {
    const key = normalizeKey(rawPath)
    files.set(key, typeof content === 'string' ? new TextEncoder().encode(content) : new Uint8Array(content))
  }

  const fs = {
    async resolve(rawPath: string, opts?: { cwd?: string; signal?: AbortSignal }): Promise<FsTarget> {
      opts?.signal?.throwIfAborted()
      const displayPath = posixPath.resolve(opts?.cwd ?? '/workspace', rawPath)
      return {
        targetKey: displayPath as FsTarget['targetKey'],
        displayPath,
      }
    },
    processPath(target: FsTarget): string {
      return target.displayPath
    },
    async stat(target: FsTarget, signal?: AbortSignal): Promise<FsInfo | undefined> {
      signal?.throwIfAborted()
      const entry = files.get(target.targetKey)
      if (!entry) {
        return undefined
      }
      return {
        version: `v${++versionCounter}` as FsVersion,
        type: 'file',
        size: virtualSizes[target.targetKey] ?? entry.byteLength,
      }
    },
    async readText(target: FsTarget, signal?: AbortSignal): Promise<string> {
      signal?.throwIfAborted()
      const entry = files.get(target.targetKey)
      if (!entry) {
        throw new FsError(`File not found: ${target.displayPath}`, 'FS_NOT_FOUND')
      }
      return new TextDecoder().decode(entry)
    },
    async readBytes(target: FsTarget, signal: AbortSignal | undefined, maxBytes: number): Promise<Uint8Array> {
      signal?.throwIfAborted()
      readBytesCalls.push({ target, maxBytes })
      const entry = files.get(target.targetKey)
      if (!entry) {
        throw new FsError(`File not found: ${target.displayPath}`, 'FS_NOT_FOUND')
      }
      const reportedSize = virtualSizes[target.targetKey] ?? entry.byteLength
      if (reportedSize > maxBytes) {
        throw new FsError(`File exceeds ${maxBytes} bytes: ${target.displayPath}`, 'FS_TOO_LARGE')
      }
      return new Uint8Array(entry)
    },
    async writeBytes(
      target: FsTarget,
      data: Uint8Array,
      expected?: FsWriteIntent,
      signal?: AbortSignal,
    ) {
      signal?.throwIfAborted()
      const existed = files.has(target.targetKey)
      if (expected?.kind === 'createIfAbsent' && existed) {
        throw new FsError(`Target already exists: ${target.displayPath}`, 'FS_NOT_OBSERVED')
      }
      const copy = new Uint8Array(data)
      writeBytesCalls.push({ target, bytes: copy, expected })
      files.set(target.targetKey, copy)
      return {
        operation: existed ? ('update' as const) : ('create' as const),
        version: `v${++versionCounter}` as FsVersion,
      }
    },
  }

  return {
    fs,
    files,
    readBytesCalls,
    writeBytesCalls,
    keyFor: normalizeKey,
  }
}

function createHarnessContext(options: {
  initialFiles?: Record<string, string | Uint8Array>
  virtualSizes?: Record<string, number>
  credentials?: Record<string, string | undefined> | null
} = {}) {
  const memFs = createMemoryFs(options.initialFiles, options.virtualSizes)
  const registeredTools = new Map<string, any>()
  const registeredSkillProviders: any[] = []

  const credentialsService =
    options.credentials === null
      ? undefined
      : {
          async resolve(ref: string) {
            const val = options.credentials?.[ref]
            return val !== undefined ? { value: val, source: 'test-store' } : undefined
          },
        }

  const ctx: any = {
    skills: {
      registerProvider(factory: (control: unknown) => unknown) {
        const provider = factory({})
        registeredSkillProviders.push(provider)
        return () => {}
      },
    },
    tools: {
      register(tool: any) {
        registeredTools.set(tool.name, tool)
        return () => {
          registeredTools.delete(tool.name)
        }
      },
    },
    fs: memFs.fs,
    ...(credentialsService ? { credentials: credentialsService } : {}),
    get(name: string) {
      return ctx[name]
    },
  }

  return {
    ctx,
    memFs,
    registeredTools,
    registeredSkillProviders,
  }
}

function makeExec() {
  return {
    signal: new AbortController().signal,
  } as any
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('pptx_craft_generate_image tool', () => {
  it('throws MISSING_API_KEY naming channel & credential ref with 0 HTTP calls and leaves promptFilePath intact', async () => {
    vi.stubEnv('ARK_API_KEY', '')
    const { ctx, memFs, registeredTools } = createHarnessContext({
      initialFiles: {
        '.pptx-craft-work/t1/prompt.txt': 'Huawei enterprise slide prompt',
      },
      credentials: {},
    })
    const { config } = createVolatileConfig({ channel: 'ark-standard' })
    const fetchMock = vi.fn()

    registerGenerateImageTool(ctx, config, { fetchImpl: fetchMock as unknown as typeof fetch })
    const tool = registeredTools.get('pptx_craft_generate_image')
    expect(tool).toBeDefined()

    const err = await tool
      .execute(
        {
          promptFilePath: '.pptx-craft-work/t1/prompt.txt',
          outputPath: '.pptx-craft-work/t1/attempt-1.png',
        },
        makeExec(),
      )
      .catch((e: unknown) => e)

    expect(err).toBeInstanceOf(PptxCraftError)
    expect((err as PptxCraftError).code).toBe('MISSING_API_KEY')
    expect((err as PptxCraftError).message).toContain('ark-standard')
    expect((err as PptxCraftError).message).toContain('ARK_API_KEY')
    expect((err as PptxCraftError).message).toContain('pptx_craft')
    expect((err as PptxCraftError).message).toContain('继续')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(memFs.files.has(memFs.keyFor('.pptx-craft-work/t1/prompt.txt'))).toBe(true)
    expect(new TextDecoder().decode(memFs.files.get(memFs.keyFor('.pptx-craft-work/t1/prompt.txt')))).toBe(
      'Huawei enterprise slide prompt',
    )
    expect(memFs.files.has(memFs.keyFor('.pptx-craft-work/t1/attempt-1.png'))).toBe(false)
  })

  it('rejects header-unsafe API keys (e.g. containing newline or space) with INVALID_API_KEY and 0 HTTP calls without leaking key', async () => {
    for (const badKey of ['sk-bad\nkey', 'sk-bad key']) {
      const { ctx, registeredTools } = createHarnessContext({
        initialFiles: {
          'prompt.txt': 'architecture diagram prompt',
        },
        credentials: {
          ARK_API_KEY: badKey,
        },
      })
      const { config } = createVolatileConfig({ channel: 'ark-standard' })
      const fetchMock = vi.fn()

      registerGenerateImageTool(ctx, config, { fetchImpl: fetchMock as unknown as typeof fetch })
      const tool = registeredTools.get('pptx_craft_generate_image')

      const err = await tool
        .execute(
          {
            promptFilePath: 'prompt.txt',
            outputPath: 'out.png',
          },
          makeExec(),
        )
        .catch((e: unknown) => e)

      expect(err).toBeInstanceOf(PptxCraftError)
      expect((err as PptxCraftError).code).toBe('INVALID_API_KEY')
      expect((err as PptxCraftError).message).not.toContain(badKey)
      expect(fetchMock).not.toHaveBeenCalled()
    }
  })

  it('throws OUTPUT_EXISTS before calling Seedream when outputPath exists and overwrite is omitted or false', async () => {
    const existingBytes = new Uint8Array([1, 2, 3, 4])
    const { ctx, memFs, registeredTools } = createHarnessContext({
      initialFiles: {
        'prompt.txt': 'architecture slide',
        'out.png': existingBytes,
      },
      credentials: {
        ARK_API_KEY: 'sk-valid-key',
      },
    })
    const { config } = createVolatileConfig()
    const fetchMock = vi.fn()

    registerGenerateImageTool(ctx, config, { fetchImpl: fetchMock as unknown as typeof fetch })
    const tool = registeredTools.get('pptx_craft_generate_image')

    const errOmitted = await tool
      .execute(
        {
          promptFilePath: 'prompt.txt',
          outputPath: 'out.png',
        },
        makeExec(),
      )
      .catch((e: unknown) => e)
    expect(errOmitted).toBeInstanceOf(PptxCraftError)
    expect((errOmitted as PptxCraftError).code).toBe('OUTPUT_EXISTS')

    const errFalse = await tool
      .execute(
        {
          promptFilePath: 'prompt.txt',
          outputPath: 'out.png',
          overwrite: false,
        },
        makeExec(),
      )
      .catch((e: unknown) => e)
    expect(errFalse).toBeInstanceOf(PptxCraftError)
    expect((errFalse as PptxCraftError).code).toBe('OUTPUT_EXISTS')

    expect(fetchMock).not.toHaveBeenCalled()
    expect(memFs.files.get(memFs.keyFor('out.png'))).toEqual(existingBytes)
  })

  it('throws INVALID_REFERENCE_IMAGE before calling Seedream when referenceImagePath has non-image bytes or exceeds MAX_REFERENCE_IMAGE_BYTES', async () => {
    const oversizedKey = posixPath.resolve('/workspace', 'huge.png')
    const { ctx, memFs, registeredTools } = createHarnessContext({
      initialFiles: {
        'prompt.txt': 'revise slide layout',
        'bad-ref.png': '<html>not an image</html>',
        'huge.png': makeFakePng(),
      },
      virtualSizes: {
        [oversizedKey]: MAX_REFERENCE_IMAGE_BYTES + 1,
      },
      credentials: {
        ARK_API_KEY: 'sk-valid-key',
      },
    })
    const { config } = createVolatileConfig()
    const fetchMock = vi.fn()

    registerGenerateImageTool(ctx, config, { fetchImpl: fetchMock as unknown as typeof fetch })
    const tool = registeredTools.get('pptx_craft_generate_image')

    const badMagicErr = await tool
      .execute(
        {
          promptFilePath: 'prompt.txt',
          outputPath: 'out.png',
          referenceImagePath: 'bad-ref.png',
        },
        makeExec(),
      )
      .catch((e: unknown) => e)
    expect(badMagicErr).toBeInstanceOf(PptxCraftError)
    expect((badMagicErr as PptxCraftError).code).toBe('INVALID_REFERENCE_IMAGE')

    const tooLargeErr = await tool
      .execute(
        {
          promptFilePath: 'prompt.txt',
          outputPath: 'out.png',
          referenceImagePath: 'huge.png',
        },
        makeExec(),
      )
      .catch((e: unknown) => e)
    expect(tooLargeErr).toBeInstanceOf(PptxCraftError)
    expect((tooLargeErr as PptxCraftError).code).toBe('INVALID_REFERENCE_IMAGE')

    expect(memFs.readBytesCalls.every((c) => c.maxBytes === MAX_REFERENCE_IMAGE_BYTES)).toBe(true)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects empty prompt file with ToolArgsError before calling Seedream', async () => {
    const { ctx, registeredTools } = createHarnessContext({
      initialFiles: {
        'empty.txt': '   \n\t  ',
      },
      credentials: {
        ARK_API_KEY: 'sk-valid-key',
      },
    })
    const { config } = createVolatileConfig()
    const fetchMock = vi.fn()

    registerGenerateImageTool(ctx, config, { fetchImpl: fetchMock as unknown as typeof fetch })
    const tool = registeredTools.get('pptx_craft_generate_image')

    const err = await tool
      .execute(
        {
          promptFilePath: 'empty.txt',
          outputPath: 'out.png',
        },
        makeExec(),
      )
      .catch((e: unknown) => e)

    expect(err).toBeInstanceOf(ToolArgsError)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('happy path: generates new PNG and reference-guided PNG via ctx.fs without leaking key or base64', async () => {
    const generatedPng = makeFakePng(2048, 1152, [0x01, 0x02, 0x03, 0x04])
    const generatedBase64 = Buffer.from(generatedPng).toString('base64')
    const refJpeg = makeFakeJpeg()
    const secretKey = 'sk-top-secret-seedream-key'

    const { ctx, memFs, registeredTools } = createHarnessContext({
      initialFiles: {
        'prompt.txt': '  Huawei cloud architecture 16:9 slide  \n',
        'ref.jpg': refJpeg,
      },
      credentials: {
        ARK_API_KEY: secretKey,
      },
    })
    const { config } = createVolatileConfig({ channel: 'ark-standard' })

    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      return new Response(JSON.stringify({ data: [{ b64_json: generatedBase64 }] }), { status: 200 })
    })

    registerGenerateImageTool(ctx, config, { fetchImpl: fetchMock as unknown as typeof fetch })
    const tool = registeredTools.get('pptx_craft_generate_image')

    // 1. Fresh generation (uses createIfAbsent guard)
    const firstArgs = {
      promptFilePath: 'prompt.txt',
      outputPath: 'slide-1.png',
    }
    const firstResult = await tool.execute(firstArgs, makeExec())

    expect(firstResult).toEqual({
      outputPath: '/workspace/slide-1.png',
      width: 2048,
      height: 1152,
      channel: 'ark-standard',
      model: 'doubao-seedream-5-5-261028',
    })
    expect(memFs.files.get(memFs.keyFor('slide-1.png'))).toEqual(generatedPng)
    expect(memFs.writeBytesCalls[0]?.expected).toEqual({ kind: 'createIfAbsent' })

    const firstBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))
    expect(firstBody.prompt).toBe('Huawei cloud architecture 16:9 slide')
    expect('image' in firstBody).toBe(false)

    const rendered = tool.output.render(firstArgs, firstResult)
    const serializedAll = JSON.stringify({ firstResult, rendered })
    expect(serializedAll).not.toContain(secretKey)
    expect(serializedAll).not.toContain(generatedBase64)

    // 2. Revision with referenceImagePath + overwrite: true (uses undefined write intent)
    const secondArgs = {
      promptFilePath: 'prompt.txt',
      outputPath: 'slide-1.png',
      referenceImagePath: 'ref.jpg',
      size: '2560x1440',
      overwrite: true,
    }
    const secondResult = await tool.execute(secondArgs, makeExec())
    expect(secondResult.outputPath).toBe('/workspace/slide-1.png')
    expect(memFs.writeBytesCalls[1]?.expected).toBeUndefined()

    const secondBody = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))
    expect(secondBody.size).toBe('2560x1440')
    expect(secondBody.image).toBe(`data:image/jpeg;base64,${Buffer.from(refJpeg).toString('base64')}`)
  })

  it('rejects invalid volatile config before any Seedream call and maps writeBytes createIfAbsent conflict to OUTPUT_EXISTS', async () => {
    const { ctx: badCfgCtx, registeredTools: badCfgTools } = createHarnessContext({
      initialFiles: { 'prompt.txt': 'architecture diagram' },
      credentials: { PPTX_CRAFT_API_KEY: 'sk-custom' },
    })
    const { config: badConfig } = createVolatileConfig({
      channel: 'custom',
      customBaseUrl: '',
      customModel: 'ep-1',
    })
    const badCfgFetch = vi.fn()
    registerGenerateImageTool(badCfgCtx, badConfig, { fetchImpl: badCfgFetch as unknown as typeof fetch })
    await expect(
      badCfgTools.get('pptx_craft_generate_image').execute(
        { promptFilePath: 'prompt.txt', outputPath: 'out.png' },
        makeExec(),
      ),
    ).rejects.toMatchObject({ code: 'INVALID_CONFIG' })
    expect(badCfgFetch).not.toHaveBeenCalled()

    // Simulate concurrent file creation between stat() and writeBytes({ kind: 'createIfAbsent' })
    const png = makeFakePng(2048, 1152)
    const { ctx: raceCtx, memFs: raceFs, registeredTools: raceTools } = createHarnessContext({
      initialFiles: { 'prompt.txt': 'architecture diagram' },
      credentials: { ARK_API_KEY: 'sk-race-key' },
    })
    const { config: raceConfig } = createVolatileConfig()
    const raceFetch = vi.fn(async () => {
      raceFs.files.set(raceFs.keyFor('race.png'), new Uint8Array([9, 9, 9]))
      return new Response(JSON.stringify({ data: [{ b64_json: Buffer.from(png).toString('base64') }] }), { status: 200 })
    })
    registerGenerateImageTool(raceCtx, raceConfig, { fetchImpl: raceFetch as unknown as typeof fetch })
    await expect(
      raceTools.get('pptx_craft_generate_image').execute(
        { promptFilePath: 'prompt.txt', outputPath: 'race.png' },
        makeExec(),
      ),
    ).rejects.toMatchObject({ code: 'OUTPUT_EXISTS' })
  })
})

describe('Host plugin entry (src/index.ts)', () => {
  it('supports running without ctx.credentials via environment fallback', async () => {
    const png = makeFakePng(2048, 1152)
    vi.stubEnv('ARK_API_KEY', 'sk-env-fallback-key')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ data: [{ b64_json: Buffer.from(png).toString('base64') }] }), { status: 200 })),
    )

    const { ctx, registeredTools } = createHarnessContext({
      initialFiles: { 'prompt.txt': 'Env fallback slide' },
      credentials: null,
    })
    const { config } = createVolatileConfig({ channel: 'ark-standard' })
    hostPlugin.apply(ctx, config)

    const result = await registeredTools.get('pptx_craft_generate_image').execute(
      { promptFilePath: 'prompt.txt', outputPath: 'env-out.png' },
      makeExec(),
    )
    expect(result).toEqual({
      outputPath: '/workspace/env-out.png',
      width: 2048,
      height: 1152,
      channel: 'ark-standard',
      model: 'doubao-seedream-5-5-261028',
    })
  })

  it('exports Cordis-compatible metadata, registers skill + tool, and reacts to Volatile config changes without remounting', async () => {
    const png = makeFakePng(2048, 1152)
    const pngB64 = Buffer.from(png).toString('base64')
    const fetchMock = vi.fn<typeof fetch>(async () => {
      return new Response(JSON.stringify({ data: [{ b64_json: pngB64 }] }), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const { ctx, registeredTools, registeredSkillProviders } = createHarnessContext({
      initialFiles: {
        'prompt.txt': 'Generate enterprise slide',
      },
      credentials: {
        ARK_API_KEY: 'sk-std-key',
        ARK_AGENT_API_KEY: 'sk-agent-key',
        PPTX_CRAFT_API_KEY: 'sk-custom-key',
      },
    })

    expect(hostPlugin.name).toBe('pptx-craft')
    expect(hostPlugin.inject).toEqual(['skills', 'tools', 'fs'])
    expect(hostPlugin.Config).toBeDefined()

    const { config, update } = createVolatileConfig({ channel: 'ark-standard' })
    hostPlugin.apply(ctx, config)

    expect(registeredSkillProviders).toHaveLength(1)
    expect(registeredSkillProviders[0].name).toBe('pptx-craft')
    const tool = registeredTools.get('pptx_craft_generate_image')
    expect(tool).toBeDefined()

    // First call uses ark-standard
    const r1 = await tool.execute({ promptFilePath: 'prompt.txt', outputPath: 'out-1.png' }, makeExec())
    expect(r1.channel).toBe('ark-standard')
    expect(r1.model).toBe('doubao-seedream-5-5-261028')
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://ark.cn-beijing.volces.com/api/v3/images/generations')
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('authorization')).toBe('Bearer sk-std-key')

    // Update Volatile config without re-calling apply()
    update({
      channel: 'ark-agent-plan',
      agentPlanModel: 'doubao-seedream-5.5',
    })

    const r2 = await tool.execute({ promptFilePath: 'prompt.txt', outputPath: 'out-2.png' }, makeExec())
    expect(r2.channel).toBe('ark-agent-plan')
    expect(r2.model).toBe('doubao-seedream-5.5')
    expect(fetchMock.mock.calls[1]?.[0]).toBe('https://ark.cn-beijing.volces.com/api/plan/v3/images/generations')
    expect(new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get('authorization')).toBe('Bearer sk-agent-key')

    // Update Volatile config to custom channel
    update({
      channel: 'custom',
      customBaseUrl: 'https://proxy.example/v1/',
      customModel: 'ep-custom-55',
    })

    const r3 = await tool.execute({ promptFilePath: 'prompt.txt', outputPath: 'out-3.png' }, makeExec())
    expect(r3.channel).toBe('custom')
    expect(r3.model).toBe('ep-custom-55')
    expect(fetchMock.mock.calls[2]?.[0]).toBe('https://proxy.example/v1/images/generations')
    expect(new Headers(fetchMock.mock.calls[2]?.[1]?.headers).get('authorization')).toBe('Bearer sk-custom-key')
  })

  it('falls back to local atomic write on DSH 0.2.2-rc.x when ctx.fs.writeBytes is absent, and rejects remote workspaces', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'pptx-craft-022-'))
    try {
      const png1 = makeFakePng(2048, 1152)
      const png2 = makeFakePng(1920, 1080)
      let callIndex = 0
      const fetchMock = vi.fn<typeof fetch>(async () => {
        const chosen = callIndex++ === 0 ? png1 : png2
        return new Response(JSON.stringify({ data: [{ b64_json: Buffer.from(chosen).toString('base64') }] }), { status: 200 })
      })
      const outFile = join(tempDir, 'nested', 'slide.png')

      const { ctx, registeredTools } = createHarnessContext({
        initialFiles: { 'prompt.txt': 'Huawei style slide' },
        credentials: { ARK_API_KEY: 'sk-022-key' },
      })
      // Simulate DSH 0.2.2-rc.5 FileSystem without writeBytes
      const fs022 = ctx.fs as Record<string, unknown>
      const origResolve = ctx.fs.resolve.bind(ctx.fs)
      delete fs022.writeBytes
      fs022.processPath = (target: { targetKey: string; displayPath: string }) => target.displayPath
      fs022.processPathFromHostPath = (hostPath: string) => hostPath
      fs022.resolve = async (p: string, opts?: { signal?: AbortSignal }) =>
        p.startsWith(tempDir) ? { targetKey: p, displayPath: p } : origResolve(p, opts)
      fs022.stat = async (target: { displayPath: string }) => {
        try {
          const bytes = await readFile(target.displayPath)
          return { type: 'file', size: bytes.byteLength }
        } catch {
          return undefined
        }
      }

      const { config } = createVolatileConfig()
      registerGenerateImageTool(ctx, config, { fetchImpl: fetchMock })
      const tool = registeredTools.get('pptx_craft_generate_image')!

      // Create new file atomically
      const res1 = await tool.execute({ promptFilePath: 'prompt.txt', outputPath: outFile }, makeExec())
      expect(res1.outputPath).toBe(outFile)
      expect(res1.width).toBe(2048)
      expect(new Uint8Array(await readFile(outFile))).toEqual(png1)

      // Overwrite existing file atomically
      const res2 = await tool.execute(
        { promptFilePath: 'prompt.txt', outputPath: outFile, overwrite: true },
        makeExec(),
      )
      expect(res2.width).toBe(1920)
      expect(new Uint8Array(await readFile(outFile))).toEqual(png2)

      // Rejects existing file when overwrite is false (before calling Seedream)
      await expect(
        tool.execute({ promptFilePath: 'prompt.txt', outputPath: outFile }, makeExec()),
      ).rejects.toMatchObject({ code: 'OUTPUT_EXISTS' })
      expect(fetchMock).toHaveBeenCalledTimes(2)

      // Rejects remote filesystem when processPathFromHostPath returns undefined
      const remoteOut = join(tempDir, 'remote.png')
      fs022.processPathFromHostPath = () => undefined
      await expect(
        tool.execute({ promptFilePath: 'prompt.txt', outputPath: remoteOut }, makeExec()),
      ).rejects.toMatchObject({ code: 'FS_IO_ERROR' })
      await expect(readFile(remoteOut)).rejects.toThrow()

      // Rejects directory outputPath with FS_NOT_REGULAR_FILE before OUTPUT_EXISTS / Seedream
      const existingDirPath = join(tempDir, 'dir-target')
      await nodeWriteFile(join(tempDir, 'placeholder.txt'), 'x')
      fs022.stat = async (target: { displayPath: string }) =>
        target.displayPath === existingDirPath ? { type: 'directory', size: 0 } : undefined
      const beforeDirCalls = fetchMock.mock.calls.length
      await expect(
        tool.execute({ promptFilePath: 'prompt.txt', outputPath: existingDirPath }, makeExec()),
      ).rejects.toMatchObject({ code: 'FS_NOT_REGULAR_FILE' })
      expect(fetchMock).toHaveBeenCalledTimes(beforeDirCalls)
    } finally {
      await rm(tempDir, { recursive: true, force: true })
    }
  })

  it('resolves relative prompt, output, and reference paths against session workingDirectory when present', async () => {
    const pngBytes = makeFakePng(2048, 1152)
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: [{ b64_json: Buffer.from(pngBytes).toString('base64') }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    )

    const { ctx, registeredTools } = createHarnessContext({
      initialFiles: {
        '/session-ws/.pptx-craft-work/task-1/prompt.txt': 'Session-relative slide prompt',
        '/session-ws/.pptx-craft-work/task-1/ref.png': makeFakePng(1024, 576),
      },
      credentials: { ARK_API_KEY: 'sk-session-cwd-key' },
    })

    const origGet = (ctx as { get?: (key: string) => unknown }).get
    ;(ctx as { get: (key: string) => unknown }).get = (key: string) => {
      if (key === 'workingDirectory') {
        return {
          async ensure(agent: { id: string }) {
            return agent.id === 'agent-1' ? '/session-ws' : undefined
          },
        }
      }
      return origGet?.(key)
    }

    const { config } = createVolatileConfig()
    registerGenerateImageTool(ctx, config, { fetchImpl: fetchMock })
    const tool = registeredTools.get('pptx_craft_generate_image')!

    const res = await tool.execute(
      {
        promptFilePath: '.pptx-craft-work/task-1/prompt.txt',
        outputPath: '.pptx-craft-work/task-1/attempt-1.png',
        referenceImagePath: '.pptx-craft-work/task-1/ref.png',
      },
      { ...makeExec(), agent: { id: 'agent-1' } } as any,
    )

    expect(res.outputPath).toBe('/session-ws/.pptx-craft-work/task-1/attempt-1.png')
    expect(res.width).toBe(2048)
    expect(res.height).toBe(1152)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
