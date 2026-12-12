import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import {
  Button,
  SettingsForm,
  SettingsSecretField,
  SettingsValueField,
  Tag,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { CHANNEL_CREDENTIAL_REFS, CHANNEL_DEFAULTS, type ChannelMode } from '../types.ts'
import type { PptxCraftSettingsFace } from './controller.ts'
import { formLabels, NS, type PptxCraftLocaleKey } from './locales.ts'
import styles from './SettingsView.module.css'

export type SettingsViewProps =
  PropsRuntime<'plugins.bundle.config'> &
  PropsLocale<typeof NS> &
  InjectFace<PptxCraftSettingsFace>

interface ChannelOptionMeta {
  readonly mode: ChannelMode
  readonly titleKey: PptxCraftLocaleKey
  readonly badgeKey: PptxCraftLocaleKey
  readonly descKey: PptxCraftLocaleKey
  readonly modelSpec: string
  readonly credRef: string
}

const CHANNEL_OPTIONS: readonly ChannelOptionMeta[] = [
  {
    mode: 'ark-standard',
    titleKey: 'channelArkStandard',
    badgeKey: 'channelArkStandardBadge',
    descKey: 'channelArkStandardDesc',
    modelSpec: CHANNEL_DEFAULTS['ark-standard'].model,
    credRef: CHANNEL_CREDENTIAL_REFS['ark-standard'],
  },
  {
    mode: 'ark-agent-plan',
    titleKey: 'channelArkAgentPlan',
    badgeKey: 'channelArkAgentPlanBadge',
    descKey: 'channelArkAgentPlanDesc',
    modelSpec: CHANNEL_DEFAULTS['ark-agent-plan'].model,
    credRef: CHANNEL_CREDENTIAL_REFS['ark-agent-plan'],
  },
  {
    mode: 'custom',
    titleKey: 'channelCustom',
    badgeKey: 'channelCustomBadge',
    descKey: 'channelCustomDesc',
    modelSpec: 'Custom OpenAI / Ark',
    credRef: CHANNEL_CREDENTIAL_REFS.custom,
  },
]

function StudioEmblem() {
  return (
    <svg className={styles.emblemSvg} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect x="4" y="8" width="32" height="22" rx="4" stroke="currentColor" strokeWidth="1.5" opacity="0.9" />
      <rect x="8.5" y="12.5" width="11" height="2.4" rx="1.2" fill="currentColor" opacity="0.92" />
      <rect x="8.5" y="17.5" width="9.5" height="8" rx="1.8" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
      <rect x="20.5" y="17.5" width="11" height="8" rx="1.8" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
      <path d="M31.5 28.5L32.7 31.8L36 33L32.7 34.2L31.5 37.5L30.3 34.2L27 33L30.3 31.8L31.5 28.5Z" fill="currentColor" />
    </svg>
  )
}

function ChannelIcon({ mode }: { mode: ChannelMode }) {
  if (mode === 'ark-standard') {
    return (
      <svg className={styles.channelIconSvg} viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path
          d="M5.5 14.5H14.2C16.02 14.5 17.5 13.06 17.5 11.28C17.5 9.64 16.25 8.29 14.62 8.1C14.12 5.76 12.04 4 9.55 4C6.76 4 4.5 6.23 4.5 8.98C4.5 9.18 4.51 9.37 4.54 9.56C3.36 10.02 2.5 11.16 2.5 12.5C2.5 13.6 3.39 14.5 4.5 14.5H5.5Z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M10.4 8.2L8.7 11.2H11.1L9.6 14"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  if (mode === 'ark-agent-plan') {
    return (
      <svg className={styles.channelIconSvg} viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path
          d="M10 2.5L12.1 7.9L17.5 10L12.1 12.1L10 17.5L7.9 12.1L2.5 10L7.9 7.9L10 2.5Z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <circle cx="10" cy="10" r="1.6" fill="currentColor" />
      </svg>
    )
  }
  return (
    <svg className={styles.channelIconSvg} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M3.5 6H16.5M3.5 10H16.5M3.5 14H16.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="7" cy="6" r="1.7" fill="var(--dsw-alias-bg-layer-1)" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="13" cy="10" r="1.7" fill="var(--dsw-alias-bg-layer-1)" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="8.5" cy="14" r="1.7" fill="var(--dsw-alias-bg-layer-1)" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  )
}

function ShieldLockIcon() {
  return (
    <svg className={styles.vaultIconSvg} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 2.6L16 5.1V9.6C16 13.45 13.44 16.73 10 17.7C6.56 16.73 4 13.45 4 9.6V5.1L10 2.6Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <rect x="7.8" y="9.5" width="4.4" height="3.6" rx="1" stroke="currentColor" strokeWidth="1.3" />
      <path d="M8.7 9.5V8.3C8.7 7.58 9.28 7 10 7C10.72 7 11.3 7.58 11.3 8.3V9.5" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  )
}

function resolveEndpointPreview(
  channel: ChannelMode,
  customBaseUrl: string,
  unsetFallback: string,
): string {
  if (channel === 'ark-standard') {
    return CHANNEL_DEFAULTS['ark-standard'].url
  }
  if (channel === 'ark-agent-plan') {
    return CHANNEL_DEFAULTS['ark-agent-plan'].url
  }
  const trimmed = customBaseUrl.trim().replace(/\/+$/, '')
  return trimmed ? `${trimmed}/images/generations` : unsetFallback
}

export function SettingsView(props: SettingsViewProps) {
  const { t } = props
  const state = props.usePptxCraftSettings((snapshot) => snapshot)

  if (props.view === 'summary') {
    return t('offlineNotice')
  }

  const disabled = !state.writable || state.saving
  const { credential } = state
  const secretStateLabel = credential.configured
    ? credential.source
      ? t('apiKeyConfiguredSource', { source: credential.source })
      : t('apiKeyConfigured')
    : t('apiKeyUnset')

  const statusTone = credential.loading
    ? 'loading'
    : credential.configured
      ? 'ready'
      : 'pending'

  const statusHeading = credential.loading
    ? t('statusChecking')
    : credential.configured
      ? t('statusReady')
      : t('statusNeedsKey')

  const endpointPreview = resolveEndpointPreview(
    state.channel,
    state.customBaseUrl.text,
    t('endpointCustomUnset'),
  )

  return (
    <SettingsForm labels={formLabels(t)} state={state} onSave={props.save} onDiscard={props.discard}>
      <div className={styles.studio}>
        {/* Executive Studio Hero Header */}
        <section className={styles.hero} aria-label={t('studioTitle')}>
          <div className={styles.heroGridBg} aria-hidden="true" />
          <div className={styles.heroMain}>
            <div className={styles.emblem}>
              <StudioEmblem />
            </div>
            <div className={styles.heroCopy}>
              <span className={styles.eyebrow}>{t('studioEyebrow')}</span>
              <h2 className={styles.heroTitle}>{t('studioTitle')}</h2>
              <p className={styles.heroSubtitle}>{t('studioSubtitle')}</p>
            </div>
          </div>

          <div className={styles.heroStatusWrap}>
            <div className={styles.statusPill} data-tone={statusTone}>
              <span className={styles.statusDot} aria-hidden="true" />
              <span className={styles.statusText}>{statusHeading}</span>
            </div>
            <div className={styles.statusMeta}>
              <code className={styles.refChip}>{credential.ref}</code>
              {!credential.configured && !credential.loading ? (
                <span className={styles.statusSub}>{t('statusOfflineAvailable')}</span>
              ) : null}
            </div>
          </div>
        </section>

        {/* Step 01: Tactile 3-Card Channel Selector */}
        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <div className={styles.sectionTitleGroup}>
              <span className={styles.stepNum}>{t('stepChannelNum')}</span>
              <div>
                <h3 className={styles.sectionTitle} id="pptx-craft-channel-heading">
                  {t('stepChannelTitle')}
                </h3>
                <p className={styles.sectionDesc}>{t('stepChannelDesc')}</p>
              </div>
            </div>
            {state.channelField.overridden ? (
              <span className={styles.badges}>
                <Tag tone="neutral">{t('overridden')}</Tag>
                <button
                  type="button"
                  className={styles.reset}
                  disabled={disabled}
                  onClick={() => {
                    props.resetField('channel')
                  }}
                >
                  {t('reset')}
                </button>
              </span>
            ) : null}
          </div>

          <div
            id="pptx-craft-channel"
            className={styles.channelGrid}
            role="radiogroup"
            aria-labelledby="pptx-craft-channel-heading"
            aria-invalid={state.channelField.invalid || undefined}
          >
            {CHANNEL_OPTIONS.map((option) => {
              const selected = state.channel === option.mode
              return (
                <button
                  key={option.mode}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled}
                  data-selected={selected || undefined}
                  className={styles.channelCard}
                  onClick={() => {
                    props.selectChannel(option.mode)
                  }}
                >
                  <div className={styles.channelCardTop}>
                    <span className={styles.channelIcon} data-selected={selected || undefined}>
                      <ChannelIcon mode={option.mode} />
                    </span>
                    <span className={styles.channelBadge} data-selected={selected || undefined}>
                      {t(option.badgeKey)}
                    </span>
                    <span className={styles.radioIndicator} data-selected={selected || undefined} aria-hidden="true">
                      {selected ? <span className={styles.radioDot} /> : null}
                    </span>
                  </div>

                  <div className={styles.channelName}>{t(option.titleKey)}</div>
                  <p className={styles.channelDesc}>{t(option.descKey)}</p>

                  <div className={styles.channelSpecs}>
                    <code className={styles.specChip}>{option.credRef}</code>
                  </div>
                </button>
              )
            })}
          </div>

          {state.channelField.invalid ? (
            <p className={styles.error} role="status">
              {t('invalidChannel')}
            </p>
          ) : null}
        </section>

        {/* Step 02: Model Routing & Encrypted Credential Vault */}
        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <div className={styles.sectionTitleGroup}>
              <span className={styles.stepNum}>{t('stepConfigNum')}</span>
              <div>
                <h3 className={styles.sectionTitle}>{t('stepConfigTitle')}</h3>
                <p className={styles.sectionDesc}>{t('stepConfigDesc')}</p>
              </div>
            </div>
          </div>

          <div className={styles.configCard}>
            {/* Active Endpoint Telemetry Strip */}
            <div className={styles.endpointStrip}>
              <span className={styles.endpointLabel}>{t('endpointLabel')}</span>
              <code className={styles.endpointValue}>{endpointPreview}</code>
            </div>

            {/* Model / Endpoint Fields */}
            <div className={styles.fieldsZone}>
              {state.channel === 'ark-standard' && (
                <SettingsValueField
                  id="pptx-craft-standard-model"
                  label={t('standardModelLabel')}
                  hint={t('standardModelHint')}
                  placeholder={CHANNEL_DEFAULTS['ark-standard'].model}
                  overriddenLabel={t('overridden')}
                  resetLabel={t('reset')}
                  invalidLabel={t('invalidModel')}
                  disabled={disabled}
                  {...state.standardModel}
                  onEdit={(text) => {
                    props.edit('standardModel', text)
                  }}
                  onReset={() => {
                    props.resetField('standardModel')
                  }}
                />
              )}

              {state.channel === 'ark-agent-plan' && (
                <SettingsValueField
                  id="pptx-craft-agent-plan-model"
                  label={t('agentPlanModelLabel')}
                  hint={t('agentPlanModelHint')}
                  placeholder={CHANNEL_DEFAULTS['ark-agent-plan'].model}
                  overriddenLabel={t('overridden')}
                  resetLabel={t('reset')}
                  invalidLabel={t('invalidModel')}
                  disabled={disabled}
                  {...state.agentPlanModel}
                  onEdit={(text) => {
                    props.edit('agentPlanModel', text)
                  }}
                  onReset={() => {
                    props.resetField('agentPlanModel')
                  }}
                />
              )}

              {state.channel === 'custom' && (
                <>
                  <SettingsValueField
                    id="pptx-craft-custom-base-url"
                    label={t('customBaseUrlLabel')}
                    hint={t('customBaseUrlHint')}
                    placeholder="https://ark.example.com/api/v3"
                    overriddenLabel={t('overridden')}
                    resetLabel={t('reset')}
                    invalidLabel={t('invalidCustomBaseUrl')}
                    disabled={disabled}
                    {...state.customBaseUrl}
                    onEdit={(text) => {
                      props.edit('customBaseUrl', text)
                    }}
                    onReset={() => {
                      props.resetField('customBaseUrl')
                    }}
                  />
                  <SettingsValueField
                    id="pptx-craft-custom-model"
                    label={t('customModelLabel')}
                    hint={t('customModelHint')}
                    overriddenLabel={t('overridden')}
                    resetLabel={t('reset')}
                    invalidLabel={t('invalidCustomModel')}
                    disabled={disabled}
                    {...state.customModel}
                    onEdit={(text) => {
                      props.edit('customModel', text)
                    }}
                    onReset={() => {
                      props.resetField('customModel')
                    }}
                  />
                </>
              )}
            </div>

            {/* Encrypted Credential Vault */}
            <div className={styles.vaultZone}>
              <div className={styles.vaultBanner}>
                <span className={styles.vaultIcon}>
                  <ShieldLockIcon />
                </span>
                <div className={styles.vaultHeaderCopy}>
                  <span className={styles.vaultTitle}>{t('vaultTitle')}</span>
                  <span className={styles.vaultSubtitle}>{t('vaultScopeHint')}</span>
                </div>
                <code className={styles.vaultRefBadge}>{credential.ref}</code>
              </div>

              <div className={styles.secretGroup}>
                <SettingsSecretField
                  id="pptx-craft-api-key"
                  label={t('apiKeyLabel', { ref: credential.ref })}
                  hint={t('apiKeyHint', { ref: credential.ref })}
                  text={credential.text}
                  disabled={!credential.writable || state.saving || credential.clearing}
                  configured={credential.configured}
                  stateLabel={secretStateLabel}
                  onEdit={(text) => {
                    props.edit('apiKey', text)
                  }}
                />

                {(credential.configured && credential.masked) || (credential.configured && credential.writable) ? (
                  <div className={styles.vaultFooterRow}>
                    {credential.configured && credential.masked ? (
                      <div className={styles.maskedPill}>
                        <span className={styles.maskedDot} aria-hidden="true" />
                        <span className={styles.maskedText}>
                          {t('apiKeyMasked', { masked: credential.masked })}
                        </span>
                      </div>
                    ) : (
                      <span />
                    )}

                    {credential.configured && credential.writable ? (
                      <div className={styles.secretActions}>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={state.saving || credential.clearing}
                          onClick={() => {
                            void props.clearCredential()
                          }}
                        >
                          {credential.clearing ? t('apiKeyClearing') : t('apiKeyClear')}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {credential.invalid ? (
                  <p className={styles.error} role="status">
                    {t('apiKeyInvalid')}
                  </p>
                ) : null}
                {credential.clearFailed ? (
                  <p className={styles.error} role="status">
                    {t('apiKeyClearFailed')}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        {/* Dual-Pipeline Readiness Strip */}
        <section className={styles.pipelineStrip} aria-label={t('pipelineTitle')}>
          <div className={styles.pipelineGrid}>
            <div className={styles.pipelineCard}>
              <div className={styles.pipelineHead}>
                <span className={styles.pipelineTitle}>{t('pipelineZeroToOneTitle')}</span>
                <span className={styles.pipelineTag} data-tone={statusTone}>
                  {statusHeading}
                </span>
              </div>
              <p className={styles.pipelineDesc}>{t('pipelineZeroToOneDesc')}</p>
            </div>

            <div className={styles.pipelineCard}>
              <div className={styles.pipelineHead}>
                <span className={styles.pipelineTitle}>{t('pipelineOfflineTitle')}</span>
                <span className={styles.pipelineTag} data-tone="ready">
                  {t('pipelineOfflineBadge')}
                </span>
              </div>
              <p className={styles.offlineNotice}>{t('offlineNotice')}</p>
            </div>
          </div>
        </section>
      </div>
    </SettingsForm>
  )
}
