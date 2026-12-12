import { PptxCraftError } from './errors.ts'
import { DEFAULT_IMAGE_SIZE, SEEDREAM_TIMEOUT_MS } from './types.ts'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export type SupportedImageMime = 'image/png' | 'image/jpeg' | 'image/webp'

export interface SeedreamReferenceImage {
  readonly bytes: Uint8Array
  readonly mime: SupportedImageMime
}

export interface SeedreamRequestParams {
  readonly endpointUrl: string
  readonly model: string
  readonly apiKey: string
  readonly prompt: string
  readonly size?: string
  readonly referenceImage?: SeedreamReferenceImage
  readonly signal?: AbortSignal
  readonly timeoutMs?: number
  readonly fetchImpl?: typeof fetch
}

export interface SeedreamImageResult {
  readonly pngBytes: Uint8Array
  readonly width: number
  readonly height: number
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const
const IHDR_CHUNK_TYPE = [0x49, 0x48, 0x44, 0x52] as const
const LEGAL_API_KEY = /^[\x21-\x7E]+$/
const STRICT_BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{4})$/

function matchesBytes(bytes: Uint8Array, offset: number, expected: readonly number[]): boolean {
  if (bytes.length < offset + expected.length) {
    return false
  }
  for (let i = 0; i < expected.length; i++) {
    if (bytes[offset + i] !== expected[i]) {
      return false
    }
  }
  return true
}

/** Detect PNG, JPEG, or WebP from leading file magic bytes. */
export function detectImageMime(bytes: Uint8Array): SupportedImageMime | undefined {
  if (matchesBytes(bytes, 0, PNG_SIGNATURE)) {
    return 'image/png'
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    bytes.length >= 12 &&
    matchesBytes(bytes, 0, [0x52, 0x49, 0x46, 0x46]) && // RIFF
    matchesBytes(bytes, 8, [0x57, 0x45, 0x42, 0x50]) // WEBP
  ) {
    return 'image/webp'
  }
  return undefined
}

/** Validate PNG signature and IHDR chunk header, returning positive image dimensions. */
export function parsePngDimensions(bytes: Uint8Array): { width: number; height: number } | undefined {
  if (bytes.length < 24 || !matchesBytes(bytes, 0, PNG_SIGNATURE)) {
    return undefined
  }
  // Use byteOffset and byteLength so subarrays/Buffer pool slices are read accurately.
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.getUint32(8, false) !== 13 || !matchesBytes(bytes, 12, IHDR_CHUNK_TYPE)) {
    return undefined
  }
  const width = view.getUint32(16, false)
  const height = view.getUint32(20, false)
  if (width <= 0 || height <= 0) {
    return undefined
  }
  return { width, height }
}

function collectSecrets(rawKey: string, trimmedKey: string): string[] {
  const candidates = new Set<string>([rawKey, trimmedKey, encodeURIComponent(trimmedKey)])
  return [...candidates].filter((s) => s.length > 0).sort((a, b) => b.length - a.length)
}

function redactSecrets(text: string, secrets: readonly string[]): string {
  let sanitized = text
  for (const secret of secrets) {
    if (sanitized.includes(secret)) {
      sanitized = sanitized.replaceAll(secret, '[REDACTED]')
    }
  }
  return sanitized
}

function extractUpstreamErrorMessage(rawText: string, secrets: readonly string[]): string {
  let detail = rawText
  try {
    const parsed = JSON.parse(rawText) as { error?: unknown; message?: unknown }
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.error === 'string') {
        detail = parsed.error
      } else if (parsed.error && typeof parsed.error === 'object' && 'message' in parsed.error) {
        const msg = (parsed.error as { message?: unknown }).message
        if (typeof msg === 'string') {
          detail = msg
        }
      } else if (typeof parsed.message === 'string') {
        detail = parsed.message
      }
    }
  } catch {
    // Non-JSON error body; keep raw text for sanitization.
  }
  const compact = redactSecrets(detail, secrets).replace(/\s+/g, ' ').trim()
  return compact.slice(0, 400)
}

function formatHttpStatusError(status: number, rawBody: string, secrets: readonly string[]): string {
  const detail = extractUpstreamErrorMessage(rawBody, secrets)
  const suffix = detail ? `: ${detail}` : ''
  if (status === 401 || status === 403 || status === 404) {
    return `Seedream API returned HTTP ${status} (verify the selected channel preset, model/endpoint ID, and API key)${suffix}`
  }
  return `Seedream API returned HTTP ${status}${suffix}`
}

function decodeStrictBase64(value: string): Uint8Array {
  if (!STRICT_BASE64.test(value)) {
    throw new PptxCraftError('Seedream API returned invalid base64 image data.', 'INVALID_PNG_RESPONSE')
  }
  return new Uint8Array(Buffer.from(value, 'base64'))
}

function validatePngPayload(bytes: Uint8Array): SeedreamImageResult {
  if (detectImageMime(bytes) !== 'image/png') {
    throw new PptxCraftError('Seedream API response is not a valid PNG image.', 'INVALID_PNG_RESPONSE')
  }
  const dims = parsePngDimensions(bytes)
  if (!dims) {
    throw new PptxCraftError('Seedream API response PNG header is missing valid IHDR dimensions.', 'INVALID_PNG_RESPONSE')
  }
  return { pngBytes: bytes, width: dims.width, height: dims.height }
}

function validateRequestParams(params: SeedreamRequestParams): {
  endpointUrl: string
  model: string
  trimmedKey: string
  secrets: string[]
} {
  let parsedEndpoint: URL
  try {
    parsedEndpoint = new URL(params.endpointUrl)
  } catch (error) {
    throw new PptxCraftError('Seedream endpoint URL is invalid.', 'INVALID_CONFIG', { cause: error })
  }
  if (parsedEndpoint.protocol !== 'http:' && parsedEndpoint.protocol !== 'https:') {
    throw new PptxCraftError(
      `Seedream endpoint URL must use http: or https: protocol (received "${parsedEndpoint.protocol}").`,
      'INVALID_CONFIG',
    )
  }

  const model = params.model.trim()
  if (!model) {
    throw new PptxCraftError('Seedream model ID must not be empty.', 'INVALID_CONFIG')
  }
  if (!params.prompt.trim()) {
    throw new PptxCraftError('Seedream prompt must not be empty.', 'INVALID_CONFIG')
  }

  const trimmedKey = params.apiKey.trim()
  if (!trimmedKey) {
    throw new PptxCraftError('API key is empty.', 'INVALID_API_KEY')
  }
  if (!LEGAL_API_KEY.test(trimmedKey)) {
    throw new PptxCraftError(
      'API key contains whitespace or characters that are unsafe for HTTP headers.',
      'INVALID_API_KEY',
    )
  }

  return {
    endpointUrl: parsedEndpoint.toString(),
    model,
    trimmedKey,
    secrets: collectSecrets(params.apiKey, trimmedKey),
  }
}

function assertHttpsUrl(rawUrl: string, label: string): URL {
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new PptxCraftError(`${label} is invalid.`, 'INVALID_PNG_RESPONSE')
  }
  if (parsed.protocol !== 'https:') {
    throw new PptxCraftError(
      `${label} must use https: protocol (received "${parsed.protocol}").`,
      'INVALID_PNG_RESPONSE',
    )
  }
  return parsed
}

async function resolveResponseBytes(
  payload: unknown,
  secrets: readonly string[],
  fetchFn: typeof fetch,
  signal: AbortSignal,
): Promise<Uint8Array> {
  if (!payload || typeof payload !== 'object') {
    throw new PptxCraftError('Seedream API returned an unexpected JSON payload.', 'INVALID_PNG_RESPONSE')
  }
  if ('error' in payload && payload.error) {
    const detail = extractUpstreamErrorMessage(JSON.stringify(payload.error), secrets)
    throw new PptxCraftError(`Seedream API returned an error: ${detail || 'unknown error'}`, 'SEEDREAM_REQUEST_FAILED')
  }
  const data = 'data' in payload ? (payload as { data?: unknown }).data : undefined
  if (!Array.isArray(data) || data.length === 0 || !data[0] || typeof data[0] !== 'object') {
    throw new PptxCraftError('Seedream API response did not include any image entry.', 'INVALID_PNG_RESPONSE')
  }

  const entry = data[0] as { b64_json?: unknown; url?: unknown }
  if (typeof entry.b64_json === 'string' && entry.b64_json.length > 0) {
    return decodeStrictBase64(entry.b64_json)
  }

  if (typeof entry.url === 'string' && entry.url.length > 0) {
    const fallbackUrl = assertHttpsUrl(entry.url, 'Seedream fallback image URL')
    const imgResponse = await fetchFn(fallbackUrl.toString(), { method: 'GET', signal })
    if (imgResponse.url) {
      assertHttpsUrl(imgResponse.url, 'Seedream fallback image redirect URL')
    }
    if (!imgResponse.ok) {
      throw new PptxCraftError(
        `Failed to download Seedream fallback image (HTTP ${imgResponse.status}).`,
        'INVALID_PNG_RESPONSE',
      )
    }
    return new Uint8Array(await imgResponse.arrayBuffer())
  }

  throw new PptxCraftError('Seedream API response entry contained neither b64_json nor url.', 'INVALID_PNG_RESPONSE')
}

/** Issue a single Seedream 5.5 image-generation POST with zero automatic retries. */
export async function requestSeedreamImage(params: SeedreamRequestParams): Promise<SeedreamImageResult> {
  const { endpointUrl, model, trimmedKey, secrets } = validateRequestParams(params)
  const fetchFn = params.fetchImpl ?? globalThis.fetch
  const timeoutMs = params.timeoutMs ?? SEEDREAM_TIMEOUT_MS
  const timeoutSignal = AbortSignal.timeout(timeoutMs)
  const combinedSignal = params.signal ? AbortSignal.any([params.signal, timeoutSignal]) : timeoutSignal

  const requestBody: Record<string, unknown> = {
    model,
    prompt: params.prompt,
    size: params.size?.trim() || DEFAULT_IMAGE_SIZE,
    output_format: 'png',
    response_format: 'b64_json',
    watermark: false,
  }
  if (params.referenceImage) {
    const { bytes, mime } = params.referenceImage
    const b64 = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64')
    requestBody.image = `data:${mime};base64,${b64}`
  }

  try {
    const response = await fetchFn(endpointUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${trimmedKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
      signal: combinedSignal,
    })

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '')
      throw new PptxCraftError(
        formatHttpStatusError(response.status, errorBody, secrets),
        'SEEDREAM_REQUEST_FAILED',
      )
    }

    const rawText = await response.text()
    let payload: unknown
    try {
      payload = JSON.parse(rawText)
    } catch {
      throw new PptxCraftError('Seedream API returned invalid JSON.', 'SEEDREAM_REQUEST_FAILED')
    }

    const imageBytes = await resolveResponseBytes(payload, secrets, fetchFn, combinedSignal)
    return validatePngPayload(imageBytes)
  } catch (error) {
    if (params.signal?.aborted) {
      throw params.signal.reason !== undefined ? params.signal.reason : error
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw error
    }
    if (timeoutSignal.aborted || (error instanceof Error && error.name === 'TimeoutError')) {
      throw new PptxCraftError(`Seedream image request timed out after ${timeoutMs}ms.`, 'SEEDREAM_REQUEST_FAILED')
    }
    if (error instanceof PptxCraftError) {
      throw error
    }
    const detail = redactSecrets(errorMessage(error), secrets)
    throw new PptxCraftError(`Seedream image request failed: ${detail}`, 'SEEDREAM_REQUEST_FAILED')
  }
}
