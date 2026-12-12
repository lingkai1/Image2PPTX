import { afterEach, describe, expect, it, vi } from 'vitest'
import { Config, resolveChannelEndpoint } from '../src/config.ts'
import { PptxCraftError } from '../src/errors.ts'
import { detectImageMime, parsePngDimensions, requestSeedreamImage } from '../src/seedream.ts'

// Minimal valid 24-byte PNG header + IHDR chunk for dimension & magic-byte assertions
function makeFakePng(width = 2048, height = 1152): Uint8Array {
  const buf = new Uint8Array(24)
  buf.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0)
  buf.set([0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52], 8) // length=13 + IHDR
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return buf
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Config schema', () => {
  it('marks all 5 channel config fields as volatile with Spec 5.3 defaults', () => {
    expect(Config.type).toBe('object')
    const dict = Config.dict as Record<string, { meta?: Record<string, unknown> }>
    expect(dict.channel?.meta?.volatile).toBe(true)
    expect(dict.channel?.meta?.default).toBe('ark-standard')
    expect(dict.standardModel?.meta?.volatile).toBe(true)
    expect(dict.standardModel?.meta?.default).toBe('doubao-seedream-5-5-261028')
    expect(dict.agentPlanModel?.meta?.volatile).toBe(true)
    expect(dict.agentPlanModel?.meta?.default).toBe('doubao-seedream-5.5')
    expect(dict.customBaseUrl?.meta?.volatile).toBe(true)
    expect(dict.customBaseUrl?.meta?.default).toBe('')
    expect(dict.customModel?.meta?.volatile).toBe(true)
    expect(dict.customModel?.meta?.default).toBe('')
  })
})

describe('resolveChannelEndpoint', () => {
  it('resolves ark-standard and ark-agent-plan defaults and credential refs', () => {
    expect(
      resolveChannelEndpoint({
        channel: 'ark-standard',
        standardModel: 'doubao-seedream-5-5-261028',
        agentPlanModel: 'doubao-seedream-5.5',
        customBaseUrl: '',
        customModel: '',
      }),
    ).toEqual({
      channel: 'ark-standard',
      url: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
      model: 'doubao-seedream-5-5-261028',
      credentialRef: 'ARK_API_KEY',
    })

    expect(
      resolveChannelEndpoint({
        channel: 'ark-agent-plan',
        standardModel: 'doubao-seedream-5-5-261028',
        agentPlanModel: 'doubao-seedream-5.5',
        customBaseUrl: '',
        customModel: '',
      }),
    ).toEqual({
      channel: 'ark-agent-plan',
      url: 'https://ark.cn-beijing.volces.com/api/plan/v3/images/generations',
      model: 'doubao-seedream-5.5',
      credentialRef: 'ARK_AGENT_API_KEY',
    })
  })

  it('normalizes custom base URLs with trailing slashes or duplicate /images/generations', () => {
    expect(
      resolveChannelEndpoint({
        channel: 'custom',
        standardModel: '',
        agentPlanModel: '',
        customBaseUrl: 'https://proxy.example/v1/',
        customModel: 'ep-123',
      }),
    ).toEqual({
      channel: 'custom',
      url: 'https://proxy.example/v1/images/generations',
      model: 'ep-123',
      credentialRef: 'PPTX_CRAFT_API_KEY',
    })

    expect(
      resolveChannelEndpoint({
        channel: 'custom',
        standardModel: '',
        agentPlanModel: '',
        customBaseUrl: 'https://proxy.example/v1/images/generations/',
        customModel: 'ep-123',
      }).url,
    ).toBe('https://proxy.example/v1/images/generations')

    expect(
      resolveChannelEndpoint({
        channel: 'custom',
        standardModel: '',
        agentPlanModel: '',
        customBaseUrl: 'http://127.0.0.1:8080',
        customModel: 'ep-local',
      }).url,
    ).toBe('http://127.0.0.1:8080/images/generations')
  })

  it('rejects non-http(s) custom URLs, malformed URLs, and empty custom or preset fields with INVALID_CONFIG', () => {
    for (const badUrl of ['file:///etc/passwd', 'ftp://proxy.example/v1', 'javascript:alert(1)', 'not-a-url', '   ']) {
      expect(() =>
        resolveChannelEndpoint({
          channel: 'custom',
          standardModel: '',
          agentPlanModel: '',
          customBaseUrl: badUrl,
          customModel: 'ep-123',
        }),
      ).toThrowError(PptxCraftError)

      try {
        resolveChannelEndpoint({
          channel: 'custom',
          standardModel: '',
          agentPlanModel: '',
          customBaseUrl: badUrl,
          customModel: 'ep-123',
        })
      } catch (error) {
        expect((error as PptxCraftError).code).toBe('INVALID_CONFIG')
      }
    }

    expect(() =>
      resolveChannelEndpoint({
        channel: 'custom',
        standardModel: '',
        agentPlanModel: '',
        customBaseUrl: 'https://proxy.example/v1',
        customModel: '   ',
      }),
    ).toThrowError(expect.objectContaining({ code: 'INVALID_CONFIG' }))

    expect(() =>
      resolveChannelEndpoint({
        channel: 'ark-standard',
        standardModel: '  ',
        agentPlanModel: 'doubao-seedream-5.5',
        customBaseUrl: '',
        customModel: '',
      }),
    ).toThrowError(expect.objectContaining({ code: 'INVALID_CONFIG' }))
  })
})

describe('detectImageMime and parsePngDimensions', () => {
  it('detects PNG, JPEG, WebP magic bytes and parses PNG IHDR dimensions even from offset views', () => {
    const png = makeFakePng(1920, 1080)
    const padded = new Uint8Array(64)
    padded.set(png, 17)
    const offsetView = padded.subarray(17, 17 + png.length)

    expect(detectImageMime(offsetView)).toBe('image/png')
    expect(parsePngDimensions(offsetView)).toEqual({ width: 1920, height: 1080 })
    expect(detectImageMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg')
    expect(detectImageMime(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))).toBe(
      'image/webp',
    )
    expect(detectImageMime(new Uint8Array([1, 2, 3, 4]))).toBeUndefined()
  })

  it('returns undefined for corrupt PNG headers, non-IHDR chunks, or zero dimensions', () => {
    const badChunk = makeFakePng(100, 100)
    badChunk[12] = 0x58 // XHDR
    expect(parsePngDimensions(badChunk)).toBeUndefined()

    const zeroDim = makeFakePng(0, 100)
    expect(parsePngDimensions(zeroDim)).toBeUndefined()

    const shortPng = makeFakePng(100, 100).subarray(0, 20)
    expect(parsePngDimensions(shortPng)).toBeUndefined()
  })
})

describe('requestSeedreamImage', () => {
  it('sends exact Seedream 5.5 body without quality or n, includes reference data URI, and parses PNG dimensions', async () => {
    const png = makeFakePng(2048, 1152)
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(url).toBe('https://ark.cn-beijing.volces.com/api/v3/images/generations')
      expect(init?.method).toBe('POST')
      const headers = new Headers(init?.headers)
      expect(headers.get('authorization')).toBe('Bearer secret-key-123')
      expect(headers.get('content-type')).toBe('application/json')

      const body = JSON.parse(String(init?.body))
      expect(body).toEqual({
        model: 'doubao-seedream-5-5-261028',
        prompt: 'test prompt',
        size: '2048x1152',
        output_format: 'png',
        response_format: 'b64_json',
        watermark: false,
        image: `data:image/png;base64,${Buffer.from(png).toString('base64')}`,
      })
      expect('quality' in body).toBe(false)
      expect('n' in body).toBe(false)
      return new Response(JSON.stringify({ data: [{ b64_json: Buffer.from(png).toString('base64') }] }), {
        status: 200,
      })
    })

    const result = await requestSeedreamImage({
      endpointUrl: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
      model: 'doubao-seedream-5-5-261028',
      apiKey: '  secret-key-123  ',
      prompt: 'test prompt',
      referenceImage: { bytes: png, mime: 'image/png' },
      signal: new AbortController().signal,
      fetchImpl: fetchMock as unknown as typeof fetch,
    })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(result.width).toBe(2048)
    expect(result.height).toBe(1152)
    expect(result.pngBytes).toEqual(png)
  })

  it('omits image field when no referenceImage is supplied and supports https fallback URL download', async () => {
    const png = makeFakePng(2048, 1152)
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(async (_url: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body))
        expect('image' in body).toBe(false)
        expect(body.size).toBe('2048x1152')
        return new Response(JSON.stringify({ data: [{ url: 'https://cdn.example/out.png' }] }), { status: 200 })
      })
      .mockImplementationOnce(async (url: string | URL | Request, init?: RequestInit) => {
        expect(url).toBe('https://cdn.example/out.png')
        const headers = new Headers(init?.headers)
        expect(headers.get('authorization')).toBeNull()
        return new Response(Buffer.from(png), { status: 200 })
      })

    const result = await requestSeedreamImage({
      endpointUrl: 'https://ark.cn-beijing.volces.com/api/plan/v3/images/generations',
      model: 'doubao-seedream-5.5',
      apiKey: 'sk-agent-key',
      prompt: 'architecture diagram',
      fetchImpl: fetchMock as unknown as typeof fetch,
    })

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(result).toEqual({ pngBytes: png, width: 2048, height: 1152 })
  })

  it('rejects empty or header-unsafe apiKeys with INVALID_API_KEY before making any HTTP call', async () => {
    for (const badKey of ['', '   ', 'sk-bad\nkey', 'sk-bad\rkey', 'sk-bad key', 'sk-中文']) {
      const fetchMock = vi.fn()
      const err = await requestSeedreamImage({
        endpointUrl: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
        model: 'doubao-seedream-5-5-261028',
        apiKey: badKey,
        prompt: 'test',
        fetchImpl: fetchMock as unknown as typeof fetch,
      }).catch((e: unknown) => e)

      expect(err).toBeInstanceOf(PptxCraftError)
      expect((err as PptxCraftError).code).toBe('INVALID_API_KEY')
      if (badKey.trim()) {
        expect((err as PptxCraftError).message).not.toContain(badKey.trim())
      }
      expect(fetchMock).not.toHaveBeenCalled()
    }
  })

  it('rejects non-PNG payload, invalid base64, and non-https fallback URLs with INVALID_PNG_RESPONSE without retrying', async () => {
    const badBytesFetch = vi.fn(async () =>
      new Response(JSON.stringify({ data: [{ b64_json: Buffer.from('not-a-png').toString('base64') }] }), {
        status: 200,
      }),
    )
    await expect(
      requestSeedreamImage({
        endpointUrl: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
        model: 'doubao-seedream-5-5-261028',
        apiKey: 'secret-key-123',
        prompt: 'test',
        size: '2048x1152',
        signal: new AbortController().signal,
        fetchImpl: badBytesFetch as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_PNG_RESPONSE' })
    expect(badBytesFetch).toHaveBeenCalledTimes(1)

    const invalidBase64Fetch = vi.fn(async () =>
      new Response(JSON.stringify({ data: [{ b64_json: 'not!valid@base64===' }] }), { status: 200 }),
    )
    await expect(
      requestSeedreamImage({
        endpointUrl: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
        model: 'doubao-seedream-5-5-261028',
        apiKey: 'secret-key-123',
        prompt: 'test',
        size: '2048x1152',
        signal: new AbortController().signal,
        fetchImpl: invalidBase64Fetch as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_PNG_RESPONSE' })
    expect(invalidBase64Fetch).toHaveBeenCalledTimes(1)

    const unsafeUrlFetch = vi.fn(async () =>
      new Response(JSON.stringify({ data: [{ url: 'http://insecure.example/img.png' }] }), { status: 200 }),
    )
    await expect(
      requestSeedreamImage({
        endpointUrl: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
        model: 'doubao-seedream-5-5-261028',
        apiKey: 'secret-key-123',
        prompt: 'test',
        size: '2048x1152',
        signal: new AbortController().signal,
        fetchImpl: unsafeUrlFetch as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_PNG_RESPONSE' })
    expect(unsafeUrlFetch).toHaveBeenCalledTimes(1)

    const emptyDataFetch = vi.fn(async () => new Response(JSON.stringify({ data: [] }), { status: 200 }))
    await expect(
      requestSeedreamImage({
        endpointUrl: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
        model: 'doubao-seedream-5-5-261028',
        apiKey: 'secret-key-123',
        prompt: 'test',
        fetchImpl: emptyDataFetch as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_PNG_RESPONSE' })
    expect(emptyDataFetch).toHaveBeenCalledTimes(1)

    const downgradedRedirectFetch = vi
      .fn()
      .mockImplementationOnce(async () =>
        new Response(JSON.stringify({ data: [{ url: 'https://cdn.example/out.png' }] }), { status: 200 }),
      )
      .mockImplementationOnce(async () => {
        const res = new Response(Buffer.from(makeFakePng()), { status: 200 })
        Object.defineProperty(res, 'url', { value: 'http://insecure.example/downgraded.png' })
        return res
      })
    await expect(
      requestSeedreamImage({
        endpointUrl: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
        model: 'doubao-seedream-5-5-261028',
        apiKey: 'secret-key-123',
        prompt: 'test',
        fetchImpl: downgradedRedirectFetch as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_PNG_RESPONSE' })
    expect(downgradedRedirectFetch).toHaveBeenCalledTimes(2)
  })

  it('redacts raw apiKey if echoed by upstream error response, 200 JSON error body, or network failure, and does not retry', async () => {
    const key = 'sk-super-secret-value-999'
    const errorFetch = vi.fn(async () => new Response(`Unauthorized for token ${key}`, { status: 401 }))
    const err = await requestSeedreamImage({
      endpointUrl: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
      model: 'doubao-seedream-5-5-261028',
      apiKey: ` ${key} `,
      prompt: 'test',
      size: '2048x1152',
      signal: new AbortController().signal,
      fetchImpl: errorFetch as unknown as typeof fetch,
    }).catch((e: unknown) => e)

    expect(errorFetch).toHaveBeenCalledTimes(1)
    expect(err).toBeInstanceOf(PptxCraftError)
    expect((err as PptxCraftError).code).toBe('SEEDREAM_REQUEST_FAILED')
    expect((err as PptxCraftError).message).not.toContain(key)

    const jsonErrorFetch = vi.fn(async () =>
      new Response(JSON.stringify({ error: { message: `Invalid token ${key}` } }), { status: 200 }),
    )
    const jsonErr = await requestSeedreamImage({
      endpointUrl: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
      model: 'doubao-seedream-5-5-261028',
      apiKey: key,
      prompt: 'test',
      fetchImpl: jsonErrorFetch as unknown as typeof fetch,
    }).catch((e: unknown) => e)
    expect(jsonErrorFetch).toHaveBeenCalledTimes(1)
    expect((jsonErr as PptxCraftError).code).toBe('SEEDREAM_REQUEST_FAILED')
    expect((jsonErr as PptxCraftError).message).not.toContain(key)

    const networkErrorFetch = vi.fn(async () => {
      throw new Error(`Socket failed with header Bearer ${key}`)
    })
    const netErr = await requestSeedreamImage({
      endpointUrl: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
      model: 'doubao-seedream-5-5-261028',
      apiKey: key,
      prompt: 'test',
      fetchImpl: networkErrorFetch as unknown as typeof fetch,
    }).catch((e: unknown) => e)
    expect(networkErrorFetch).toHaveBeenCalledTimes(1)
    expect((netErr as PptxCraftError).code).toBe('SEEDREAM_REQUEST_FAILED')
    expect((netErr as PptxCraftError).message).not.toContain(key)
  })

  it('uses 300s default timeout, fails cleanly on timeout without retrying, and propagates AbortError on cancellation', async () => {
    const png = makeFakePng(2048, 1152)
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout')
    const okFetch = vi.fn(
      async () => new Response(JSON.stringify({ data: [{ b64_json: Buffer.from(png).toString('base64') }] }), { status: 200 }),
    )
    await requestSeedreamImage({
      endpointUrl: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
      model: 'doubao-seedream-5-5-261028',
      apiKey: 'sk-valid-key',
      prompt: 'test',
      fetchImpl: okFetch as unknown as typeof fetch,
    })
    expect(timeoutSpy).toHaveBeenCalledWith(300_000)

    const slowFetch = vi.fn(
      (_url: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true })
        }),
    )
    const timeoutErr = await requestSeedreamImage({
      endpointUrl: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
      model: 'doubao-seedream-5-5-261028',
      apiKey: 'sk-valid-key',
      prompt: 'test',
      timeoutMs: 15,
      fetchImpl: slowFetch as unknown as typeof fetch,
    }).catch((e: unknown) => e)
    expect(slowFetch).toHaveBeenCalledTimes(1)
    expect(timeoutErr).toBeInstanceOf(PptxCraftError)
    expect((timeoutErr as PptxCraftError).code).toBe('SEEDREAM_REQUEST_FAILED')

    const ac = new AbortController()
    ac.abort()
    await expect(
      requestSeedreamImage({
        endpointUrl: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
        model: 'doubao-seedream-5-5-261028',
        apiKey: 'sk-valid-key',
        prompt: 'test',
        size: '2048x1152',
        signal: ac.signal,
        fetchImpl: vi.fn(async (_u, init) => {
          init?.signal?.throwIfAborted()
          return new Response()
        }) as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ name: 'AbortError' })
  })
})
