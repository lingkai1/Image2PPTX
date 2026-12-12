import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client'
import { createSnapshotStore, type SnapshotStore } from '@deepseek-ai/dsh-client-store'
import {
  SettingsFormModel,
  settingsTextField,
  type SettingsFieldState,
  type SettingsFormActions,
  type SettingsFormShell,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import {
  CHANNEL_CREDENTIAL_REFS,
  type ChannelMode,
  type PptxCraftConfigValues,
} from '../types.ts'

export const HOST_SETTINGS_NS = 'pptx-craft'
export const BUNDLE_PACKAGE_NAME = 'pptx_craft'

const SECRET_FIELD = 'apiKey'
const CHANNELS: readonly ChannelMode[] = ['ark-standard', 'ark-agent-plan', 'custom']
const LEGAL_API_KEY_PATTERN = /^[\x21-\x7E]+$/

export type PptxCraftConfigField = keyof PptxCraftConfigValues
export type PptxCraftSettingsField = PptxCraftConfigField | typeof SECRET_FIELD

export interface PptxCraftCredentialState extends SettingsFieldState {
  readonly ref: string
  readonly configured: boolean
  readonly writable: boolean
  readonly source?: string
  readonly masked?: string
  readonly loading: boolean
  readonly clearing: boolean
  readonly clearFailed: boolean
  readonly describeError?: string
}

export interface PptxCraftSettingsState extends SettingsFormShell {
  readonly channel: ChannelMode
  readonly channelField: SettingsFieldState
  readonly standardModel: SettingsFieldState
  readonly agentPlanModel: SettingsFieldState
  readonly customBaseUrl: SettingsFieldState
  readonly customModel: SettingsFieldState
  readonly credential: PptxCraftCredentialState
}

export interface PptxCraftSettingsFace extends Pick<SettingsFormActions, 'save' | 'discard'> {
  readonly hooks: {
    readonly pptxCraftSettings: SnapshotStore<PptxCraftSettingsState>
  }
  readonly selectChannel: (channel: ChannelMode) => void
  readonly edit: (field: PptxCraftSettingsField, text: string) => void
  readonly resetField: (field: PptxCraftConfigField) => void
  readonly clearCredential: () => Promise<void>
}

interface InternalCredentialStatus {
  readonly ref: string
  readonly configured: boolean
  readonly writable: boolean
  readonly source?: string
  readonly masked?: string
  readonly loading: boolean
  readonly clearing: boolean
  readonly clearFailed: boolean
  readonly describeError?: string
}

interface CredentialViews {
  readonly [ref: string]:
    | {
        readonly configured: boolean
        readonly writable: boolean
        readonly source?: string
        readonly masked?: string
      }
    | undefined
}

function isChannelMode(value: string): value is ChannelMode {
  return (CHANNELS as readonly string[]).includes(value)
}

/** Validate custom endpoint base URL using the same http(s) and credential-free rules as Host config. */
export function isValidCustomBaseUrl(raw: string): boolean {
  const trimmed = raw.trim()
  if (!trimmed) return false
  try {
    const parsed = new URL(trimmed)
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && !parsed.username && !parsed.password
  } catch {
    return false
  }
}

function isValidApiKeyDraft(raw: string): boolean {
  const trimmed = raw.trim()
  return trimmed === '' || LEGAL_API_KEY_PATTERN.test(trimmed)
}

/**
 * Staged settings and credential controller for the `pptx_craft` `plugins.bundle.config` view.
 *
 * Ordinary config fields (`channel`, model names, `customBaseUrl`) stage through `SettingsFormModel`
 * over `ctx.configForms.get('pptx-craft')`. Credentials stay write-only via `ctx.remote.credentials`
 * and never enter config mutations or UI plaintext state.
 */
export class PptxCraftSettingsController {
  private readonly form: SettingsFormModel<PptxCraftConfigValues>
  private readonly store: SnapshotStore<PptxCraftSettingsState>
  private readonly unsubscribe: Array<() => void> = []
  private credential: InternalCredentialStatus
  private credentialDraft: { ref: string; text: string }
  private savingRef: string
  private readSequence = 0
  private droppingDraft = false
  private disposed = false

  constructor(
    private readonly scope: ConfigForm<PptxCraftConfigValues>,
    private readonly ctx: ClientContext,
  ) {
    this.form = new SettingsFormModel<PptxCraftConfigValues>(
      scope,
      [
        {
          ...settingsTextField('channel'),
          parse: (text) => {
            const trimmed = text.trim()
            if (trimmed === '') return { kind: 'clear' }
            return isChannelMode(trimmed) ? { kind: 'set', value: trimmed } : undefined
          },
        },
        settingsTextField('standardModel'),
        settingsTextField('agentPlanModel'),
        settingsTextField('customBaseUrl'),
        settingsTextField('customModel'),
      ],
      [{ field: SECRET_FIELD, write: (text) => this.writeKey(text) }],
    )

    const initialRef = CHANNEL_CREDENTIAL_REFS[this.activeChannel()]
    this.credential = {
      ref: initialRef,
      configured: false,
      writable: true,
      loading: true,
      clearing: false,
      clearFailed: false,
    }
    this.credentialDraft = { ref: initialRef, text: '' }
    this.savingRef = initialRef

    this.store = createSnapshotStore(this.projection())

    const formShellStore = this.form.bind(() => this.form.shell())
    this.unsubscribe.push(
      formShellStore.subscribe(() => {
        this.onFormOrScopeChange()
      }),
    )

    if (typeof ctx.remote?.$on === 'function') {
      this.unsubscribe.push(
        ctx.remote.$on('credentials/reference-updated', (ref: string) => {
          this.refreshCredential(ref)
        }),
      )
    }

    if (typeof ctx.on === 'function') {
      this.unsubscribe.push(
        ctx.on('connection/reset', () => {
          void this.readCredential(this.activeRef())
        }),
      )
    }

    void this.readCredential(initialRef)
  }

  getSnapshot(): PptxCraftSettingsState {
    return this.store.getSnapshot()
  }

  subscribe(listener: () => void): () => void {
    return this.store.subscribe(listener)
  }

  selectChannel(channel: ChannelMode): void {
    if (this.disposed) return
    const composed = (this.scope.getSnapshot().base as Partial<PptxCraftConfigValues> | undefined)?.channel
    if (composed === channel) {
      this.form.actions().resetField('channel')
    } else {
      this.form.actions().edit('channel', channel)
    }
  }

  edit(field: PptxCraftSettingsField, text: string): void {
    if (this.disposed) return
    if (field === SECRET_FIELD) {
      if (!this.credential.writable) return
      const ref = this.activeRef()
      this.credential = { ...this.credential, clearFailed: false }
      this.credentialDraft = { ref, text }
      this.form.actions().edit(SECRET_FIELD, text)
      return
    }
    if (field === 'channel') {
      const trimmed = text.trim()
      if (isChannelMode(trimmed)) {
        this.selectChannel(trimmed)
      } else {
        this.form.actions().edit('channel', text)
      }
      return
    }
    this.form.actions().edit(field, text)
  }

  resetField(field: PptxCraftConfigField): void {
    if (this.disposed) return
    this.form.actions().resetField(field)
  }

  async save(): Promise<void> {
    if (this.disposed) return
    const state = this.projection()
    if (!state.available || state.invalid || state.saving) return
    this.savingRef = this.credentialDraft.ref
    await this.form.save()
    if (!this.disposed && this.form.field(SECRET_FIELD).text === '') {
      this.credentialDraft = { ref: this.activeRef(), text: '' }
      this.publish()
    }
  }

  discard(): void {
    if (this.disposed) return
    this.credentialDraft = { ref: this.activeRef(), text: '' }
    this.credential = { ...this.credential, clearFailed: false }
    this.form.actions().discard()
  }

  async clearCredential(): Promise<void> {
    if (this.disposed || !this.credential.writable || this.credential.clearing || this.form.shell().saving) {
      return
    }
    const ref = this.credential.ref
    this.credential = { ...this.credential, clearing: true, clearFailed: false }
    this.dropKeyDraft(ref)
    this.publish()

    try {
      const result = await this.ctx.remote.credentials.unset(ref)
      if (this.disposed || this.activeRef() !== ref) return
      if (result && typeof result === 'object' && 'ok' in result && !result.ok) {
        this.credential = { ...this.credential, clearing: false, clearFailed: true }
        this.publish()
        return
      }
      this.credential = { ...this.credential, clearing: false, clearFailed: false }
      await this.readCredential(ref)
    } catch {
      if (this.disposed || this.activeRef() !== ref) return
      this.credential = { ...this.credential, clearing: false, clearFailed: true }
      this.publish()
    }
  }

  refreshCredential(ref: string): void {
    if (this.disposed || ref !== this.activeRef()) return
    void this.readCredential(ref)
  }

  inject(): PptxCraftSettingsFace {
    return {
      hooks: { pptxCraftSettings: this.store },
      selectChannel: (channel) => {
        this.selectChannel(channel)
      },
      edit: (field, text) => {
        this.edit(field, text)
      },
      resetField: (field) => {
        this.resetField(field)
      },
      clearCredential: () => this.clearCredential(),
      save: () => {
        void this.save()
      },
      discard: () => {
        this.discard()
      },
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    for (const off of this.unsubscribe) {
      off()
    }
    this.unsubscribe.length = 0
    this.form.dispose()
  }

  private activeChannel(): ChannelMode {
    const raw = this.form.field('channel').text.trim()
    return isChannelMode(raw) ? raw : 'ark-standard'
  }

  private activeRef(): string {
    return CHANNEL_CREDENTIAL_REFS[this.activeChannel()]
  }

  private onFormOrScopeChange(): void {
    if (this.disposed || this.droppingDraft) return
    const nextRef = this.activeRef()
    if (nextRef !== this.credential.ref) {
      this.dropKeyDraft(nextRef)
      this.credential = {
        ref: nextRef,
        configured: false,
        writable: true,
        loading: true,
        clearing: false,
        clearFailed: false,
      }
      this.readSequence += 1
      this.publish()
      void this.readCredential(nextRef)
      return
    }
    this.publish()
  }

  private dropKeyDraft(nextRef: string): void {
    this.credentialDraft = { ref: nextRef, text: '' }
    if (this.form.field(SECRET_FIELD).text === '') return
    this.droppingDraft = true
    try {
      this.form.actions().edit(SECRET_FIELD, '')
    } finally {
      this.droppingDraft = false
    }
  }

  private async readCredential(targetRef: string): Promise<CredentialViews | undefined> {
    if (this.disposed) return undefined
    const sequence = ++this.readSequence
    try {
      const response = await this.ctx.remote.credentials.describe([targetRef])
      if (this.disposed) return undefined
      if (!response || !response.ok) {
        if (sequence === this.readSequence && targetRef === this.activeRef()) {
          this.credential = {
            ...this.credential,
            loading: false,
            describeError: response?.error?.message ?? 'Failed to describe credential',
          }
          this.publish()
        }
        return undefined
      }
      const views: CredentialViews = response.value
      if (sequence !== this.readSequence || targetRef !== this.activeRef()) {
        return views
      }
      const view = views[targetRef]
      this.credential = {
        ref: targetRef,
        configured: view?.configured ?? false,
        writable: view?.writable ?? true,
        ...(view?.source !== undefined ? { source: view.source } : {}),
        ...(view?.masked !== undefined ? { masked: view.masked } : {}),
        loading: false,
        clearing: this.credential.clearing,
        clearFailed: this.credential.clearFailed,
      }
      this.publish()
      return views
    } catch (error) {
      if (!this.disposed && sequence === this.readSequence && targetRef === this.activeRef()) {
        this.credential = {
          ...this.credential,
          loading: false,
          describeError: error instanceof Error ? error.message : String(error),
        }
        this.publish()
      }
      return undefined
    }
  }

  private async writeKey(value: string): Promise<boolean> {
    const ref = this.savingRef
    try {
      const setResult = await this.ctx.remote.credentials.set(ref, value)
      if (setResult && typeof setResult === 'object' && 'ok' in setResult && !setResult.ok) {
        return false
      }
      const views = await this.readCredential(ref)
      return views?.[ref]?.configured ?? false
    } catch {
      return false
    }
  }

  private projection(): PptxCraftSettingsState {
    const shell = this.form.shell()
    const channelField = this.form.field('channel')
    const channel = this.activeChannel()
    const base = this.scope.getSnapshot().base as Partial<PptxCraftConfigValues> | undefined

    const rawStandardModel = this.form.field('standardModel')
    const standardInvalid =
      channel === 'ark-standard' &&
      rawStandardModel.text.trim() === '' &&
      !(typeof base?.standardModel === 'string' && base.standardModel.trim().length > 0)
    const standardModel: SettingsFieldState = {
      ...rawStandardModel,
      invalid: rawStandardModel.invalid || standardInvalid,
    }

    const rawAgentPlanModel = this.form.field('agentPlanModel')
    const agentPlanInvalid =
      channel === 'ark-agent-plan' &&
      rawAgentPlanModel.text.trim() === '' &&
      !(typeof base?.agentPlanModel === 'string' && base.agentPlanModel.trim().length > 0)
    const agentPlanModel: SettingsFieldState = {
      ...rawAgentPlanModel,
      invalid: rawAgentPlanModel.invalid || agentPlanInvalid,
    }

    const rawCustomBaseUrl = this.form.field('customBaseUrl')
    const customBaseUrlInvalid = channel === 'custom' && !isValidCustomBaseUrl(rawCustomBaseUrl.text)
    const customBaseUrl: SettingsFieldState = {
      ...rawCustomBaseUrl,
      invalid: rawCustomBaseUrl.invalid || customBaseUrlInvalid,
    }

    const rawCustomModel = this.form.field('customModel')
    const customModelInvalid = channel === 'custom' && rawCustomModel.text.trim() === ''
    const customModel: SettingsFieldState = {
      ...rawCustomModel,
      invalid: rawCustomModel.invalid || customModelInvalid,
    }

    const secretField = this.form.field(SECRET_FIELD)
    const secretText = this.credentialDraft.ref === this.credential.ref ? secretField.text : ''
    const credentialInvalid = !isValidApiKeyDraft(secretText)
    const credential: PptxCraftCredentialState = {
      ...this.credential,
      text: secretText,
      overridden: false,
      invalid: credentialInvalid,
    }

    const invalid =
      shell.invalid ||
      standardModel.invalid ||
      agentPlanModel.invalid ||
      customBaseUrl.invalid ||
      customModel.invalid ||
      credentialInvalid

    return {
      ...shell,
      invalid,
      channel,
      channelField,
      standardModel,
      agentPlanModel,
      customBaseUrl,
      customModel,
      credential,
    }
  }

  private publish(): void {
    if (this.disposed) return
    this.store.set(this.projection())
  }
}
