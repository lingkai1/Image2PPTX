import Schema from '@deepseek-ai/schemastery'
import { PptxCraftError } from './errors.ts'
import {
  CHANNEL_CREDENTIAL_REFS,
  CHANNEL_DEFAULTS,
  type ChannelMode,
  type PptxCraftConfig,
  type PptxCraftConfigValues,
} from './types.ts'

export interface ResolvedChannelEndpoint {
  readonly channel: ChannelMode
  readonly url: string
  readonly model: string
  readonly credentialRef: string
}

export const Config = Schema.object({
  channel: Schema.union([
    Schema.const('ark-standard').description('Volcengine Ark Standard API (pay-as-you-go / endpoint)'),
    Schema.const('ark-agent-plan').description('Volcengine Ark Agent Plan'),
    Schema.const('custom').description('Custom Seedream-compatible endpoint'),
  ])
    .default('ark-standard')
    .description('Volcengine Ark Seedream 5.5 channel preset.')
    .volatile(),
  standardModel: Schema.string()
    .default(CHANNEL_DEFAULTS['ark-standard'].model)
    .description('Model ID or endpoint ID (ep-...) for Ark Standard.')
    .volatile(),
  agentPlanModel: Schema.string()
    .default(CHANNEL_DEFAULTS['ark-agent-plan'].model)
    .description('Model name for Ark Agent Plan.')
    .volatile(),
  customBaseUrl: Schema.string()
    .default('')
    .description('Base URL for a custom Seedream-compatible endpoint.')
    .volatile(),
  customModel: Schema.string()
    .default('')
    .description('Model ID for a custom Seedream-compatible endpoint.')
    .volatile(),
})

// Compile-time check ensuring Config resolves to PptxCraftConfig with Volatile fields.
type _AssertConfigContract<T extends PptxCraftConfig> = T
type _VerifiedConfigContract = _AssertConfigContract<ReturnType<typeof Config>>

const IMAGES_GENERATIONS_SUFFIX = '/images/generations'

function normalizeCustomEndpointUrl(rawBaseUrl: string): string {
  const trimmed = rawBaseUrl.trim()
  if (!trimmed) {
    throw new PptxCraftError(
      'Custom base URL must not be empty when channel is set to "custom".',
      'INVALID_CONFIG',
    )
  }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch (error) {
    throw new PptxCraftError('Custom base URL must be a valid http: or https: URL.', 'INVALID_CONFIG', {
      cause: error,
    })
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new PptxCraftError(
      `Custom base URL must use http: or https: protocol (received "${parsed.protocol}").`,
      'INVALID_CONFIG',
    )
  }

  if (parsed.username || parsed.password) {
    throw new PptxCraftError('Custom base URL must not embed credentials in the URL.', 'INVALID_CONFIG')
  }

  let basePath = parsed.pathname.replace(/\/+$/, '')
  while (basePath.endsWith(IMAGES_GENERATIONS_SUFFIX)) {
    basePath = basePath.slice(0, -IMAGES_GENERATIONS_SUFFIX.length)
  }
  parsed.pathname = `${basePath}${IMAGES_GENERATIONS_SUFFIX}`
  parsed.hash = ''
  return parsed.toString()
}

function resolvePresetEndpoint(
  channel: 'ark-standard' | 'ark-agent-plan',
  rawModel: string | undefined,
): ResolvedChannelEndpoint {
  const model = (rawModel ?? '').trim()
  if (!model) {
    throw new PptxCraftError(`Model ID must not be empty for channel "${channel}".`, 'INVALID_CONFIG')
  }
  return {
    channel,
    url: CHANNEL_DEFAULTS[channel].url,
    model,
    credentialRef: CHANNEL_CREDENTIAL_REFS[channel],
  }
}

/** Resolve active Seedream endpoint URL, model, and credential ref from config values. */
export function resolveChannelEndpoint(values: PptxCraftConfigValues): ResolvedChannelEndpoint {
  switch (values.channel) {
    case 'ark-standard':
      return resolvePresetEndpoint('ark-standard', values.standardModel)
    case 'ark-agent-plan':
      return resolvePresetEndpoint('ark-agent-plan', values.agentPlanModel)
    case 'custom': {
      const model = (values.customModel ?? '').trim()
      if (!model) {
        throw new PptxCraftError(
          'Custom model ID must not be empty when channel is set to "custom".',
          'INVALID_CONFIG',
        )
      }
      return {
        channel: 'custom',
        url: normalizeCustomEndpointUrl(values.customBaseUrl ?? ''),
        model,
        credentialRef: CHANNEL_CREDENTIAL_REFS.custom,
      }
    }
    default:
      throw new PptxCraftError(`Unsupported channel mode: ${String(values.channel)}`, 'INVALID_CONFIG')
  }
}
