import type { SettingsFormLabels } from '@deepseek-ai/dsh-client-ui-primitives/client'

/** Locale namespace registered by the pptx_craft client plugin. */
export const NS = 'pptxCraft'

/** English copy (source of dictionary keys). */
export const en = {
  channelLabel: 'Volcengine Ark Channel',
  channelHint: 'Select the Seedream 5.5 API channel used for 0-to-1 slide image generation.',
  channelArkStandard: 'Volcengine Ark Standard API (Pay-as-you-go / Endpoint)',
  channelArkAgentPlan: 'Volcengine Ark Agent Plan',
  channelCustom: 'Custom Endpoint',
  standardModelLabel: 'Model / Endpoint ID',
  standardModelHint: 'Default: doubao-seedream-5-5-261028. You may also enter an Ark endpoint ID (ep-...).',
  agentPlanModelLabel: 'Agent Plan Model',
  agentPlanModelHint: 'Default: doubao-seedream-5.5.',
  customBaseUrlLabel: 'Base URL',
  customBaseUrlHint:
    'Enter an http:// or https:// base URL (e.g. https://ark.example.com/api/v3). /images/generations is appended automatically.',
  customModelLabel: 'Model ID',
  customModelHint: 'Required when using a custom Seedream-compatible endpoint.',
  apiKeyLabel: 'API Key ({ref})',
  apiKeyHint:
    'Stored securely in DeepSeek Harness credentials under {ref}. Never saved in config files; leave blank to keep the existing key.',
  apiKeyConfigured: 'Configured',
  apiKeyConfiguredSource: 'Configured ({source})',
  apiKeyUnset: 'Not configured',
  apiKeyClear: 'Clear saved key',
  apiKeyClearing: 'Clearing…',
  apiKeyClearFailed: 'Failed to clear the saved API key. Please try again.',
  apiKeyMasked: 'Current key: {masked}',
  apiKeyInvalid: 'API key must use printable non-whitespace ASCII characters without line breaks.',
  invalidChannel: 'Choose a valid channel preset.',
  invalidModel: 'Model ID must not be empty.',
  invalidCustomBaseUrl: 'Enter a valid http:// or https:// URL without embedded credentials.',
  invalidCustomModel: 'Enter a non-empty model ID for the custom endpoint.',
  offlineNotice:
    'An API key is only needed for 0-to-1 image generation; converting uploaded images or SVGs to PPTX requires no configuration.',
  overridden: 'Overridden',
  reset: 'Reset to default',
  unavailable: 'PPTX Craft settings are unavailable because the host plugin is not loaded.',
  readOnly: 'This deployment stores settings read-only.',
  saveFailed: 'Could not save settings or credentials. Review your inputs and try again.',
  save: 'Save',
  saving: 'Saving…',
} as const

/** Union of all locale keys in the pptxCraft namespace. */
export type PptxCraftLocaleKey = keyof typeof en

/** Simplified Chinese copy. */
export const zh: Record<PptxCraftLocaleKey, string> = {
  channelLabel: '火山方舟通道',
  channelHint: '选择用于 0-1 生成幻灯片图像时的 Seedream 5.5 接口通道。',
  channelArkStandard: '标准火山方舟 API（按量 / 接入点）',
  channelArkAgentPlan: '火山方舟 Agent Plan 套餐',
  channelCustom: '自定义端点',
  standardModelLabel: '模型 / 接入点 ID',
  standardModelHint: '默认：doubao-seedream-5-5-261028，也可填写自定义推理接入点 ID（ep-...）。',
  agentPlanModelLabel: 'Agent Plan 模型名称',
  agentPlanModelHint: '默认：doubao-seedream-5.5。',
  customBaseUrlLabel: '接口 Base URL',
  customBaseUrlHint:
    '填写 http:// 或 https:// 开头的地址（如 https://ark.example.com/api/v3），插件会自动补全 /images/generations。',
  customModelLabel: '模型 ID',
  customModelHint: '使用自定义 Seedream 兼容端点时必填。',
  apiKeyLabel: 'API Key（{ref}）',
  apiKeyHint: '密钥仅保存在 DeepSeek Harness 凭据库（{ref}）中，绝不写入配置文件；留空保存将保留现有密钥。',
  apiKeyConfigured: '已配置',
  apiKeyConfiguredSource: '已配置（{source}）',
  apiKeyUnset: '未配置',
  apiKeyClear: '清除已存密钥',
  apiKeyClearing: '清除中…',
  apiKeyClearFailed: '清除已存密钥失败，请重试。',
  apiKeyMasked: '当前密钥：{masked}',
  apiKeyInvalid: 'API Key 不能包含换行符、空格或非 ASCII 控制字符。',
  invalidChannel: '请选择有效的火山方舟通道。',
  invalidModel: '模型 ID 不能为空。',
  invalidCustomBaseUrl: '请输入有效的 http:// 或 https:// URL，且不能在 URL 中嵌入用户名或密码。',
  invalidCustomModel: '自定义端点模式下必须填写模型 ID。',
  offlineNotice: '仅在使用 0-1 生图功能时需要配置 Key；上传图片转 SVG / PPTX 无需配置',
  overridden: '已覆盖',
  reset: '恢复默认',
  unavailable: 'PPTX Craft 宿主插件当前未加载，暂时无法修改配置。',
  readOnly: '本部署的设置为只读。',
  saveFailed: '保存配置或凭据失败，请检查输入后重试。',
  save: '保存',
  saving: '保存中…',
}

/** Build the frame labels consumed by DSH `SettingsForm`. */
export function formLabels(t: (key: PptxCraftLocaleKey) => string): SettingsFormLabels {
  return {
    unavailable: t('unavailable'),
    readOnly: t('readOnly'),
    saveFailed: t('saveFailed'),
    save: t('save'),
    saving: t('saving'),
  }
}
