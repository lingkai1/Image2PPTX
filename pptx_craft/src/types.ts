import type { Volatile } from '@deepseek-ai/cordis'

export type ChannelMode = 'ark-standard' | 'ark-agent-plan' | 'custom'

export type PptxCraftConfigValues = {
  channel: ChannelMode
  standardModel: string
  agentPlanModel: string
  customBaseUrl: string
  customModel: string
}

export type PptxCraftConfig = {
  readonly channel: Volatile<ChannelMode>
  readonly standardModel: Volatile<string>
  readonly agentPlanModel: Volatile<string>
  readonly customBaseUrl: Volatile<string>
  readonly customModel: Volatile<string>
}

export const DEFAULT_IMAGE_SIZE = '2048x1152'
export const SEEDREAM_TIMEOUT_MS = 300_000
export const MAX_REFERENCE_IMAGE_BYTES = 15 * 1024 * 1024

export const CHANNEL_DEFAULTS = {
  'ark-standard': {
    url: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
    model: 'doubao-seedream-5-5-261028',
  },
  'ark-agent-plan': {
    url: 'https://ark.cn-beijing.volces.com/api/plan/v3/images/generations',
    model: 'doubao-seedream-5.5',
  },
  custom: {
    url: '',
    model: '',
  },
} as const satisfies Readonly<Record<ChannelMode, { readonly url: string; readonly model: string }>>

export const CHANNEL_CREDENTIAL_REFS = {
  'ark-standard': 'ARK_API_KEY',
  'ark-agent-plan': 'ARK_AGENT_API_KEY',
  custom: 'PPTX_CRAFT_API_KEY',
} as const satisfies Readonly<Record<ChannelMode, string>>
