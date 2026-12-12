import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import {
  Button,
  SettingsForm,
  SettingsSecretField,
  SettingsValueField,
  Tag,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { CHANNEL_DEFAULTS, type ChannelMode } from '../types.ts'
import type { PptxCraftSettingsFace } from './controller.ts'
import { formLabels, NS } from './locales.ts'
import styles from './SettingsView.module.css'

export type SettingsViewProps =
  PropsRuntime<'plugins.bundle.config'> &
  PropsLocale<typeof NS> &
  InjectFace<PptxCraftSettingsFace>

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

  return (
    <SettingsForm labels={formLabels(t)} state={state} onSave={props.save} onDiscard={props.discard}>
      <div className={styles.section}>
        <div className={styles.field}>
          <div className={styles.fieldHead}>
            <label className={styles.label} htmlFor="pptx-craft-channel">
              {t('channelLabel')}
            </label>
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
          <select
            id="pptx-craft-channel"
            className={styles.select}
            value={state.channel}
            disabled={disabled}
            aria-invalid={state.channelField.invalid || undefined}
            onChange={(event) => {
              props.selectChannel(event.target.value as ChannelMode)
            }}
          >
            <option value="ark-standard">{t('channelArkStandard')}</option>
            <option value="ark-agent-plan">{t('channelArkAgentPlan')}</option>
            <option value="custom">{t('channelCustom')}</option>
          </select>
          {state.channelField.invalid ? (
            <p className={styles.error} role="status">
              {t('invalidChannel')}
            </p>
          ) : (
            <p className={styles.hint}>{t('channelHint')}</p>
          )}
        </div>

        <div className={styles.panel}>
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
            {credential.configured && credential.masked ? (
              <p className={styles.hint}>{t('apiKeyMasked', { masked: credential.masked })}</p>
            ) : null}
            {credential.invalid ? (
              <p className={styles.error} role="status">
                {t('apiKeyInvalid')}
              </p>
            ) : null}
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
            {credential.clearFailed ? (
              <p className={styles.error} role="status">
                {t('apiKeyClearFailed')}
              </p>
            ) : null}
          </div>
        </div>

        <p className={styles.offlineNotice}>{t('offlineNotice')}</p>
      </div>
    </SettingsForm>
  )
}
