import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  ConfigForm,
  ConfigFormSnapshot,
} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {
  RemoteCredentialStatus,
  RemoteResult,
  SettingsPathOpView,
} from '@deepseek-ai/dsh-api-remotes/client'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}
import { CHANNEL_CREDENTIAL_REFS, type PptxCraftConfigValues } from '../src/types.ts'
import { PptxCraftSettingsController, type PptxCraftSettingsState } from '../src/client/controller.ts'
import { NS, en, zh, type PptxCraftLocaleKey } from '../src/client/locales.ts'
import { SettingsView } from '../src/client/SettingsView.tsx'
import * as clientEntry from '../src/client/index.ts'

const DEFAULT_VALUES: PptxCraftConfigValues = {
  channel: 'ark-standard',
  standardModel: 'doubao-seedream-5-5-261028',
  agentPlanModel: 'doubao-seedream-5.5',
  customBaseUrl: '',
  customModel: '',
}

function createStubConfigScope(
  initial: Partial<ConfigFormSnapshot<PptxCraftConfigValues>> = {},
  options: { acceptMutate?: boolean } = {},
) {
  let snapshot: ConfigFormSnapshot<PptxCraftConfigValues> = {
    status: 'ready',
    value: { ...DEFAULT_VALUES, ...(initial.value ?? {}) },
    base: { ...DEFAULT_VALUES, ...((initial.base as Partial<PptxCraftConfigValues> | undefined) ?? {}) },
    user: { ...((initial.user as Record<string, unknown> | undefined) ?? {}) },
    writable: true,
    revision: 1,
    ...initial,
  }
  const listeners = new Set<() => void>()
  const acceptMutate = options.acceptMutate ?? true

  const mutate = vi.fn(async (ops: readonly SettingsPathOpView[]) => {
    if (!acceptMutate) {
      return false
    }
    const nextValue: Record<string, unknown> = { ...(snapshot.value ?? DEFAULT_VALUES) }
    const nextUser: Record<string, unknown> = { ...((snapshot.user as Record<string, unknown>) ?? {}) }
    const baseObj = (snapshot.base as Record<string, unknown>) ?? DEFAULT_VALUES
    for (const op of ops) {
      const field = op.path[0]
      if (!field) continue
      if (op.op === 'set') {
        nextValue[field] = op.value
        nextUser[field] = op.value
      } else {
        delete nextUser[field]
        nextValue[field] = baseObj[field]
      }
    }
    snapshot = {
      ...snapshot,
      value: nextValue as PptxCraftConfigValues,
      user: nextUser,
      revision: (snapshot.revision ?? 0) + 1,
    }
    for (const listener of [...listeners]) {
      listener()
    }
    return true
  })

  const scope: ConfigForm<PptxCraftConfigValues> = {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    mutate,
    set: (field, value) => mutate([{ op: 'set', path: [field], value }]),
    unset: (field) => mutate([{ op: 'unset', path: [field] }]),
  }

  return {
    scope,
    mutate,
    listenerCount: () => listeners.size,
    publish(patch: Partial<ConfigFormSnapshot<PptxCraftConfigValues>>) {
      snapshot = { ...snapshot, ...patch }
      for (const listener of [...listeners]) {
        listener()
      }
    },
  }
}

function createClientMockEnv(options: {
  initialCredentials?: Record<string, RemoteCredentialStatus>
  scope?: ReturnType<typeof createStubConfigScope>
  useSlotsInject?: boolean
} = {}) {
  const credentialStore = new Map<string, RemoteCredentialStatus>(
    Object.entries(options.initialCredentials ?? {}),
  )
  const remoteListeners = new Map<string, Set<(...args: any[]) => void>>()
  const ctxListeners = new Map<string, Set<(...args: any[]) => void>>()
  const localeRegistrations: Array<{ ns: string; dicts: Record<string, Record<string, string>>; disposed: boolean }> = []
  const slotRegistrations: Array<{ slot: any; component: any; disposed: boolean }> = []
  let slotDeclared = true
  const slotDeclarationListeners = new Set<() => void>()

  const describe = vi.fn(
    async (refs: string[]): Promise<RemoteResult<Record<string, RemoteCredentialStatus>>> => ({
      ok: true,
      value: Object.fromEntries(
        refs.map((ref) => [
          ref,
          credentialStore.get(ref) ?? { configured: false, writable: true },
        ]),
      ),
    }),
  )

  const set = vi.fn(async (ref: string, _value: string): Promise<RemoteResult<void>> => {
    const existing = credentialStore.get(ref)
    if (existing && !existing.writable) {
      return { ok: false, error: { code: 'credential/rejected', message: `${ref} is read-only` } }
    }
    credentialStore.set(ref, {
      configured: true,
      writable: true,
      source: 'file',
      masked: 'sk-****',
    })
    return { ok: true, value: undefined }
  })

  const unset = vi.fn(async (ref: string): Promise<RemoteResult<void>> => {
    const existing = credentialStore.get(ref)
    if (existing && !existing.writable) {
      return { ok: false, error: { code: 'credential/rejected', message: `${ref} is read-only` } }
    }
    credentialStore.delete(ref)
    return { ok: true, value: undefined }
  })

  const scopeHolder = options.scope ?? createStubConfigScope()

  const slotsService: any = {
    register: vi.fn((slot: any, component?: any) => {
      const record = { slot, component, disposed: false }
      slotRegistrations.push(record)
      return () => {
        record.disposed = true
      }
    }),
  }

  if (options.useSlotsInject) {
    slotsService.inject = vi.fn((key: string, callback: () => () => void) => {
      expect(key).toBe('plugins.bundle.config')
      let activeDispose: (() => void) | undefined
      const sync = () => {
        if (slotDeclared && !activeDispose) {
          activeDispose = callback()
        } else if (!slotDeclared && activeDispose) {
          activeDispose()
          activeDispose = undefined
        }
      }
      slotDeclarationListeners.add(sync)
      sync()
      return () => {
        slotDeclarationListeners.delete(sync)
        activeDispose?.()
        activeDispose = undefined
      }
    })
  }

  const ctx: any = {
    slots: slotsService,
    locale: {
      register: vi.fn((ns: string, dicts: Record<string, Record<string, string>>) => {
        const entry = { ns, dicts, disposed: false }
        localeRegistrations.push(entry)
        return () => {
          entry.disposed = true
        }
      }),
    },
    configForms: {
      get: vi.fn((_pluginId: string) => scopeHolder.scope),
    },
    remote: {
      credentials: { describe, set, unset },
      $on: vi.fn((event: string, listener: (...args: any[]) => void) => {
        let setForEvent = remoteListeners.get(event)
        if (!setForEvent) {
          setForEvent = new Set()
          remoteListeners.set(event, setForEvent)
        }
        setForEvent.add(listener)
        return () => {
          setForEvent?.delete(listener)
        }
      }),
    },
    on: vi.fn((event: string, listener: (...args: any[]) => void) => {
      let setForEvent = ctxListeners.get(event)
      if (!setForEvent) {
        setForEvent = new Set()
        ctxListeners.set(event, setForEvent)
      }
      setForEvent.add(listener)
      return () => {
        setForEvent?.delete(listener)
      }
    }),
  }

  return {
    ctx,
    scopeHolder,
    credentialStore,
    describe,
    set,
    unset,
    localeRegistrations,
    slotRegistrations,
    setSlotDeclared(declared: boolean) {
      slotDeclared = declared
      for (const listener of [...slotDeclarationListeners]) {
        listener()
      }
    },
    emitRemote(event: string, ...args: any[]) {
      for (const listener of [...(remoteListeners.get(event) ?? [])]) {
        listener(...args)
      }
    },
    emitCtx(event: string, ...args: any[]) {
      for (const listener of [...(ctxListeners.get(event) ?? [])]) {
        listener(...args)
      }
    },
    remoteListenerCount: (event: string) => remoteListeners.get(event)?.size ?? 0,
    ctxListenerCount: (event: string) => ctxListeners.get(event)?.size ?? 0,
  }
}

function collectNodes(node: any, out: any[] = []): any[] {
  if (!node || typeof node !== 'object') return out
  if (Array.isArray(node)) {
    for (const item of node) collectNodes(item, out)
    return out
  }
  if ('type' in node && 'props' in node) {
    out.push(node)
    if (node.props && 'children' in node.props) {
      collectNodes(node.props.children, out)
    }
  }
  return out
}

function renderSettingsTree(state: PptxCraftSettingsState, overrides: Record<string, any> = {}) {
  const t = (key: PptxCraftLocaleKey, params?: Record<string, unknown>) => {
    const raw = en[key]
    if (!params) return raw
    return raw.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in params ? String(params[name]) : match,
    )
  }
  const tree = SettingsView({
    view: 'page',
    t,
    usePptxCraftSettings: ((selector?: (s: PptxCraftSettingsState) => any) =>
      selector ? selector(state) : state) as any,
    selectChannel: vi.fn(),
    edit: vi.fn(),
    resetField: vi.fn(),
    clearCredential: vi.fn(async () => {}),
    save: vi.fn(),
    discard: vi.fn(),
    ...overrides,
  })
  return collectNodes(tree)
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('PptxCraftSettingsController & SettingsView', () => {
  it('loads default ark-standard channel credential status via describe([ARK_API_KEY]) without exposing plaintext', async () => {
    const env = createClientMockEnv({
      initialCredentials: {
        ARK_API_KEY: {
          configured: true,
          writable: false,
          source: 'env',
          masked: 'sk-12****78',
        },
      },
    })

    const controller = new PptxCraftSettingsController(env.scopeHolder.scope, env.ctx)
    try {
      expect(env.describe).toHaveBeenCalledTimes(1)
      expect(env.describe).toHaveBeenCalledWith(['ARK_API_KEY'])

      await vi.waitFor(() => {
        expect(controller.getSnapshot().credential.loading).toBe(false)
      })

      const state = controller.getSnapshot()
      expect(state.channel).toBe('ark-standard')
      expect(state.credential).toMatchObject({
        ref: 'ARK_API_KEY',
        configured: true,
        writable: false,
        source: 'env',
        masked: 'sk-12****78',
        text: '',
      })
      expect('value' in state.credential).toBe(false)

      const nodes = renderSettingsTree(state)
      const secretField = nodes.find((n) => n.props?.id === 'pptx-craft-api-key')
      expect(secretField).toBeDefined()
      expect(secretField.props.text).toBe('')
      expect(secretField.props.configured).toBe(true)
      expect(secretField.props.disabled).toBe(true)
      // Read-only env credential must not show Clear button
      const clearBtn = nodes.find(
        (n) => typeof n.props?.children === 'string' && n.props.children === en.apiKeyClear,
      )
      expect(clearBtn).toBeUndefined()
    } finally {
      controller.dispose()
    }
  })

  it('switches channel from ark-standard to ark-agent-plan, discards unsaved key draft, and queries describe([ARK_AGENT_API_KEY])', async () => {
    const env = createClientMockEnv({
      initialCredentials: {
        ARK_API_KEY: { configured: true, writable: true, source: 'file' },
        ARK_AGENT_API_KEY: { configured: false, writable: true },
        PPTX_CRAFT_API_KEY: { configured: true, writable: true, source: 'file' },
      },
    })

    const controller = new PptxCraftSettingsController(env.scopeHolder.scope, env.ctx)
    try {
      await vi.waitFor(() => expect(controller.getSnapshot().credential.loading).toBe(false))

      // Stage an unsaved key draft under ark-standard
      controller.edit('apiKey', 'sk-unsaved-standard-secret')
      expect(controller.getSnapshot().credential.text).toBe('sk-unsaved-standard-secret')
      expect(controller.getSnapshot().dirty).toBe(true)

      // Switch to ark-agent-plan
      controller.selectChannel('ark-agent-plan')

      const afterSwitch = controller.getSnapshot()
      expect(afterSwitch.channel).toBe('ark-agent-plan')
      expect(afterSwitch.credential.ref).toBe(CHANNEL_CREDENTIAL_REFS['ark-agent-plan'])
      expect(afterSwitch.credential.text).toBe('')
      expect(env.describe).toHaveBeenLastCalledWith(['ARK_AGENT_API_KEY'])

      await vi.waitFor(() => expect(controller.getSnapshot().credential.loading).toBe(false))
      expect(controller.getSnapshot().credential.configured).toBe(false)

      // Save after switching channel must NOT write the discarded standard draft under ARK_AGENT_API_KEY or ARK_API_KEY
      await controller.save()
      expect(env.set).not.toHaveBeenCalled()
      expect(env.scopeHolder.mutate).toHaveBeenCalledWith(
        [{ op: 'set', path: ['channel'], value: 'ark-agent-plan' }],
        expect.any(Number),
      )

      // Switch to custom -> ref becomes PPTX_CRAFT_API_KEY, draft discarded again
      controller.edit('apiKey', 'sk-unsaved-agent-secret')
      expect(controller.getSnapshot().credential.text).toBe('sk-unsaved-agent-secret')
      controller.selectChannel('custom')
      expect(controller.getSnapshot().credential.ref).toBe('PPTX_CRAFT_API_KEY')
      expect(controller.getSnapshot().credential.text).toBe('')
      expect(env.describe).toHaveBeenLastCalledWith(['PPTX_CRAFT_API_KEY'])
      await vi.waitFor(() => expect(controller.getSnapshot().credential.configured).toBe(true))
    } finally {
      controller.dispose()
    }
  })

  it('ignores out-of-order describe() responses so slow earlier channel responses do not overwrite active state', async () => {
    const slowStandard = deferred<RemoteResult<Record<string, RemoteCredentialStatus>>>()
    const fastAgent = deferred<RemoteResult<Record<string, RemoteCredentialStatus>>>()
    const env = createClientMockEnv()
    env.describe
      .mockImplementationOnce(() => slowStandard.promise)
      .mockImplementationOnce(() => fastAgent.promise)

    const controller = new PptxCraftSettingsController(env.scopeHolder.scope, env.ctx)
    try {
      expect(env.describe).toHaveBeenNthCalledWith(1, ['ARK_API_KEY'])

      controller.selectChannel('ark-agent-plan')
      expect(env.describe).toHaveBeenNthCalledWith(2, ['ARK_AGENT_API_KEY'])

      // Newer channel settles first as unconfigured
      fastAgent.resolve({
        ok: true,
        value: { ARK_AGENT_API_KEY: { configured: false, writable: true } },
      })
      await vi.waitFor(() => expect(controller.getSnapshot().credential.loading).toBe(false))
      expect(controller.getSnapshot().credential).toMatchObject({
        ref: 'ARK_AGENT_API_KEY',
        configured: false,
      })

      // Older slow ARK_API_KEY describe settles afterward as configured: true -> MUST be ignored
      slowStandard.resolve({
        ok: true,
        value: { ARK_API_KEY: { configured: true, writable: true, source: 'file', masked: 'sk-old' } },
      })
      await Promise.resolve()
      await Promise.resolve()

      expect(controller.getSnapshot().channel).toBe('ark-agent-plan')
      expect(controller.getSnapshot().credential).toMatchObject({
        ref: 'ARK_AGENT_API_KEY',
        configured: false,
      })
      expect(controller.getSnapshot().credential.masked).toBeUndefined()

      // Same-ref out-of-order race: stale read finishes after newer reference-updated read
      const staleSameRef = deferred<RemoteResult<Record<string, RemoteCredentialStatus>>>()
      const freshSameRef = deferred<RemoteResult<Record<string, RemoteCredentialStatus>>>()
      env.describe
        .mockImplementationOnce(() => staleSameRef.promise)
        .mockImplementationOnce(() => freshSameRef.promise)

      env.emitCtx('connection/reset')
      env.emitRemote('credentials/reference-updated', 'ARK_AGENT_API_KEY')

      freshSameRef.resolve({
        ok: true,
        value: { ARK_AGENT_API_KEY: { configured: true, writable: true, source: 'file' } },
      })
      await vi.waitFor(() => expect(controller.getSnapshot().credential.configured).toBe(true))

      staleSameRef.resolve({
        ok: true,
        value: { ARK_AGENT_API_KEY: { configured: false, writable: true } },
      })
      await Promise.resolve()
      await Promise.resolve()

      expect(controller.getSnapshot().credential.configured).toBe(true)
    } finally {
      controller.dispose()
      slowStandard.resolve({ ok: true, value: {} })
      fastAgent.resolve({ ok: true, value: {} })
    }
  })

  it('saves config edits + credential set, clears via unset, re-reads describe, and makes zero Seedream HTTP calls', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)

    const env = createClientMockEnv()
    const controller = new PptxCraftSettingsController(env.scopeHolder.scope, env.ctx)
    try {
      await vi.waitFor(() => expect(controller.getSnapshot().credential.loading).toBe(false))

      controller.edit('standardModel', 'ep-20261210-demo')
      controller.edit('apiKey', '  sk-secret-key-999  ')
      expect(controller.getSnapshot().dirty).toBe(true)
      expect(env.scopeHolder.mutate).not.toHaveBeenCalled()
      expect(env.set).not.toHaveBeenCalled()

      await controller.save()

      expect(env.scopeHolder.mutate).toHaveBeenCalledTimes(1)
      const [ops] = env.scopeHolder.mutate.mock.calls[0]!
      expect(ops).toEqual([{ op: 'set', path: ['standardModel'], value: 'ep-20261210-demo' }])
      expect(JSON.stringify(ops)).not.toContain('sk-secret-key-999')

      expect(env.set).toHaveBeenCalledTimes(1)
      expect(env.set).toHaveBeenCalledWith('ARK_API_KEY', 'sk-secret-key-999')
      expect(env.describe).toHaveBeenLastCalledWith(['ARK_API_KEY'])

      expect(controller.getSnapshot()).toMatchObject({
        dirty: false,
        failed: false,
        credential: {
          ref: 'ARK_API_KEY',
          configured: true,
          writable: true,
          text: '',
        },
      })
      expect(fetchSpy).not.toHaveBeenCalled()

      // Clear button appears when configured && writable and invokes clearCredential on click
      const clearCredentialSpy = vi.fn(async () => {
        await controller.clearCredential()
      })
      const configuredNodes = renderSettingsTree(controller.getSnapshot(), {
        clearCredential: clearCredentialSpy,
      })
      const clearButton = configuredNodes.find(
        (n) => typeof n.props?.children === 'string' && n.props.children === en.apiKeyClear,
      )
      expect(clearButton).toBeDefined()

      // Clear saved credential via button click -> unset and re-read describe
      clearButton.props.onClick()
      expect(clearCredentialSpy).toHaveBeenCalledTimes(1)
      await vi.waitFor(() => {
        expect(controller.getSnapshot().credential.configured).toBe(false)
      })
      expect(env.unset).toHaveBeenCalledTimes(1)
      expect(env.unset).toHaveBeenCalledWith('ARK_API_KEY')
      expect(env.describe).toHaveBeenLastCalledWith(['ARK_API_KEY'])
      expect(controller.getSnapshot().credential).toMatchObject({
        ref: 'ARK_API_KEY',
        configured: false,
        clearing: false,
        clearFailed: false,
      })

      // Whitespace-only draft writes nothing
      controller.edit('apiKey', '   ')
      expect(controller.getSnapshot().dirty).toBe(false)
      await controller.save()
      expect(env.set).toHaveBeenCalledTimes(1)

      // Illegal key draft with newline blocks save
      controller.edit('apiKey', 'sk-bad\nkey')
      expect(controller.getSnapshot().credential.invalid).toBe(true)
      expect(controller.getSnapshot().invalid).toBe(true)
      await controller.save()
      expect(env.set).toHaveBeenCalledTimes(1)
      expect(fetchSpy).not.toHaveBeenCalled()
    } finally {
      controller.dispose()
    }
  })

  it('aborts credential write and keeps drafts when scope.mutate refuses the save', async () => {
    const scope = createStubConfigScope({}, { acceptMutate: false })
    const env = createClientMockEnv({ scope })
    const controller = new PptxCraftSettingsController(scope.scope, env.ctx)
    try {
      await vi.waitFor(() => expect(controller.getSnapshot().credential.loading).toBe(false))
      controller.edit('standardModel', 'ep-refused')
      controller.edit('apiKey', 'sk-keep-me')

      await controller.save()

      expect(scope.mutate).toHaveBeenCalledTimes(1)
      expect(env.set).not.toHaveBeenCalled()
      expect(controller.getSnapshot().failed).toBe(true)
      expect(controller.getSnapshot().standardModel.text).toBe('ep-refused')
      expect(controller.getSnapshot().credential.text).toBe('sk-keep-me')
    } finally {
      controller.dispose()
    }
  })

  it('blocks save on custom channel when customBaseUrl is non-http(s) or customModel is empty', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)

    const env = createClientMockEnv()
    const controller = new PptxCraftSettingsController(env.scopeHolder.scope, env.ctx)
    try {
      await vi.waitFor(() => expect(controller.getSnapshot().credential.loading).toBe(false))

      controller.selectChannel('custom')
      // Empty customBaseUrl and customModel are invalid
      expect(controller.getSnapshot().customBaseUrl.invalid).toBe(true)
      expect(controller.getSnapshot().customModel.invalid).toBe(true)
      expect(controller.getSnapshot().invalid).toBe(true)

      await controller.save()
      expect(env.scopeHolder.mutate).not.toHaveBeenCalled()
      expect(env.set).not.toHaveBeenCalled()

      // Non-http(s) / malformed / embedded credentials URLs remain blocked
      controller.edit('customModel', 'seedream-custom')
      expect(controller.getSnapshot().customModel.invalid).toBe(false)

      for (const badUrl of ['ftp://ark.example.com/v1', 'not-a-url', 'https://user:pass@ark.example.com/v1']) {
        controller.edit('customBaseUrl', badUrl)
        expect(controller.getSnapshot().customBaseUrl.invalid).toBe(true)
        expect(controller.getSnapshot().invalid).toBe(true)
        await controller.save()
        expect(env.scopeHolder.mutate).not.toHaveBeenCalled()
      }

      // Empty customModel with valid URL is also blocked
      controller.edit('customBaseUrl', 'https://proxy.example.com/v1')
      controller.edit('customModel', '   ')
      expect(controller.getSnapshot().customBaseUrl.invalid).toBe(false)
      expect(controller.getSnapshot().customModel.invalid).toBe(true)
      expect(controller.getSnapshot().invalid).toBe(true)
      await controller.save()
      expect(env.scopeHolder.mutate).not.toHaveBeenCalled()

      // Valid customBaseUrl + customModel allows save
      controller.edit('customModel', 'seedream-5-5-custom')
      expect(controller.getSnapshot().invalid).toBe(false)
      await controller.save()

      expect(env.scopeHolder.mutate).toHaveBeenCalledTimes(1)
      expect(env.scopeHolder.mutate.mock.calls[0]?.[0]).toEqual([
        { op: 'set', path: ['channel'], value: 'custom' },
        { op: 'set', path: ['customModel'], value: 'seedream-5-5-custom' },
        { op: 'set', path: ['customBaseUrl'], value: 'https://proxy.example.com/v1' },
      ])
      expect(fetchSpy).not.toHaveBeenCalled()
    } finally {
      controller.dispose()
    }
  })

  it('registers locale + plugins.bundle.config slot with key pptx_craft in apply(ctx) and cleans up on dispose', async () => {
    expect(clientEntry.inject).toEqual(['slots', 'locale', 'remote', 'remote.credentials', 'configForms'])

    const env = createClientMockEnv({ useSlotsInject: true })
    env.setSlotDeclared(false)

    const dispose = clientEntry.apply(env.ctx)

    // Locale namespace registered with required zh & en copy
    expect(env.localeRegistrations).toHaveLength(1)
    expect(env.localeRegistrations[0]?.ns).toBe(NS)
    expect(env.localeRegistrations[0]?.dicts.zh).toMatchObject({
      channelArkStandard: '标准火山方舟 API（按量 / 接入点）',
      channelArkAgentPlan: '火山方舟 Agent Plan 套餐',
      channelCustom: '自定义端点',
      offlineNotice: '仅在使用 0-1 生图功能时需要配置 Key；上传图片转 SVG / PPTX 无需配置',
    })
    expect(Object.keys(env.localeRegistrations[0]?.dicts.zh ?? {}).sort()).toEqual(
      Object.keys(env.localeRegistrations[0]?.dicts.en ?? {}).sort(),
    )

    // Slot waits for declaration, then registers with key 'pptx_craft'
    expect(env.slotRegistrations).toHaveLength(0)
    env.setSlotDeclared(true)
    expect(env.slotRegistrations).toHaveLength(1)

    const reg = env.slotRegistrations[0]!
    expect(reg.slot).toMatchObject({
      name: 'plugins.bundle.config',
      key: 'pptx_craft',
      locale: NS,
    })
    expect(reg.component).toBe(SettingsView)

    const face = reg.slot.inject()
    expect(Object.keys(face.hooks)).toEqual(['pptxCraftSettings'])
    expect(env.scopeHolder.listenerCount()).toBeGreaterThan(0)
    expect(env.remoteListenerCount('credentials/reference-updated')).toBe(1)
    expect(env.ctxListenerCount('connection/reset')).toBe(1)

    // Verify rendering for each channel via injected face
    const snapshot: PptxCraftSettingsState = face.hooks.pptxCraftSettings.getSnapshot()
    const stdNodes = renderSettingsTree(snapshot)
    expect(stdNodes.some((n) => n.props?.id === 'pptx-craft-standard-model')).toBe(true)
    expect(stdNodes.some((n) => n.props?.id === 'pptx-craft-agent-plan-model')).toBe(false)
    expect(stdNodes.some((n) => n.props?.children === en.offlineNotice)).toBe(true)

    face.selectChannel('ark-agent-plan')
    const agentNodes = renderSettingsTree(face.hooks.pptxCraftSettings.getSnapshot())
    expect(agentNodes.some((n) => n.props?.id === 'pptx-craft-agent-plan-model')).toBe(true)
    expect(agentNodes.some((n) => n.props?.id === 'pptx-craft-standard-model')).toBe(false)

    face.selectChannel('custom')
    const customNodes = renderSettingsTree(face.hooks.pptxCraftSettings.getSnapshot())
    expect(customNodes.some((n) => n.props?.id === 'pptx-craft-custom-base-url')).toBe(true)
    expect(customNodes.some((n) => n.props?.id === 'pptx-craft-custom-model')).toBe(true)

    // Summary view renders offline notice safely
    const summaryText = SettingsView({
      view: 'summary',
      t: ((key: PptxCraftLocaleKey) => en[key]) as any,
      usePptxCraftSettings: (() => face.hooks.pptxCraftSettings.getSnapshot()) as any,
      selectChannel: face.selectChannel,
      edit: face.edit,
      resetField: face.resetField,
      clearCredential: face.clearCredential,
      save: face.save,
      discard: face.discard,
    })
    expect(summaryText).toBe(en.offlineNotice)

    // Resetting channel restores base channel ('ark-standard') and re-queries ARK_API_KEY
    face.resetField('channel')
    expect(face.hooks.pptxCraftSettings.getSnapshot().channel).toBe('ark-standard')
    expect(env.describe).toHaveBeenLastCalledWith(['ARK_API_KEY'])

    // Dispose cleans up slot registration, locale, scope listener, and remote/ctx event listeners
    dispose()
    expect(reg.disposed).toBe(true)
    expect(env.localeRegistrations[0]?.disposed).toBe(true)
    expect(env.scopeHolder.listenerCount()).toBe(0)
    expect(env.remoteListenerCount('credentials/reference-updated')).toBe(0)
    expect(env.ctxListenerCount('connection/reset')).toBe(0)
  })

  it('supports slots.register-only hosts, loading->ready scope transitions, discard, and clearCredential failures', async () => {
    const scope = createStubConfigScope({
      status: 'loading',
      value: undefined,
      writable: false,
      revision: undefined,
    })
    const env = createClientMockEnv({
      scope,
      useSlotsInject: false,
      initialCredentials: {
        ARK_AGENT_API_KEY: { configured: true, writable: true, source: 'file' },
      },
    })

    const dispose = clientEntry.apply(env.ctx)
    try {
      expect(env.slotRegistrations).toHaveLength(1)
      const face = env.slotRegistrations[0]!.slot.inject()

      // Unavailable while scope is loading
      expect(face.hooks.pptxCraftSettings.getSnapshot().available).toBe(false)

      // Scope becomes ready with ark-agent-plan -> switches ref and queries ARK_AGENT_API_KEY
      scope.publish({
        status: 'ready',
        writable: true,
        revision: 2,
        value: { ...DEFAULT_VALUES, channel: 'ark-agent-plan' },
      })
      expect(env.describe).toHaveBeenLastCalledWith(['ARK_AGENT_API_KEY'])
      await vi.waitFor(() => expect(face.hooks.pptxCraftSettings.getSnapshot().credential.configured).toBe(true))

      // Unrelated reference-updated does not re-read; matching one does
      const readsBefore = env.describe.mock.calls.length
      env.emitRemote('credentials/reference-updated', 'ARK_API_KEY')
      expect(env.describe).toHaveBeenCalledTimes(readsBefore)
      env.emitRemote('credentials/reference-updated', 'ARK_AGENT_API_KEY')
      expect(env.describe).toHaveBeenCalledTimes(readsBefore + 1)

      // Discard clears unsaved edits & key draft
      face.edit('agentPlanModel', 'custom-draft')
      face.edit('apiKey', 'sk-discard-me')
      expect(face.hooks.pptxCraftSettings.getSnapshot().dirty).toBe(true)
      face.discard()
      expect(face.hooks.pptxCraftSettings.getSnapshot().dirty).toBe(false)
      expect(face.hooks.pptxCraftSettings.getSnapshot().credential.text).toBe('')

      // clearCredential failure surfaces clearFailed without crashing
      env.unset.mockResolvedValueOnce({
        ok: false,
        error: { code: 'credential/rejected', message: 'locked' },
      })
      await face.clearCredential()
      expect(face.hooks.pptxCraftSettings.getSnapshot().credential.clearFailed).toBe(true)
      expect(face.hooks.pptxCraftSettings.getSnapshot().credential.clearing).toBe(false)
    } finally {
      dispose()
    }
  })

  it('renders 3-card radio channel selector, live readiness status pill, and active endpoint preview', async () => {
    const env = createClientMockEnv({
      initialCredentials: {
        ARK_API_KEY: { configured: false, writable: true },
        ARK_AGENT_API_KEY: { configured: true, writable: true, source: 'file', masked: 'ark-****78c' },
      },
    })
    const controller = new PptxCraftSettingsController(env.scopeHolder.scope, env.ctx)
    try {
      await vi.waitFor(() => expect(controller.getSnapshot().credential.loading).toBe(false))

      const selectChannelSpy = vi.fn((mode) => {
        controller.selectChannel(mode)
      })

      // Unconfigured standard channel shows pending readiness and 3 radio cards
      const stdNodes = renderSettingsTree(controller.getSnapshot(), { selectChannel: selectChannelSpy })
      const radios = stdNodes.filter((n) => n.props?.role === 'radio')
      expect(radios).toHaveLength(3)
      expect(radios[0]?.props['aria-checked']).toBe(true)
      expect(radios[1]?.props['aria-checked']).toBe(false)
      expect(stdNodes.some((n) => n.props?.children === en.statusNeedsKey)).toBe(true)
      expect(
        stdNodes.some(
          (n) =>
            typeof n.props?.children === 'string' &&
            n.props.children.includes('ark.cn-beijing.volces.com/api/v3/images/generations'),
        ),
      ).toBe(true)

      // Clicking Agent Plan card switches channel & updates readiness pill + endpoint preview
      radios[1]!.props.onClick()
      expect(selectChannelSpy).toHaveBeenCalledWith('ark-agent-plan')
      await vi.waitFor(() => expect(controller.getSnapshot().credential.loading).toBe(false))

      const agentNodes = renderSettingsTree(controller.getSnapshot(), { selectChannel: selectChannelSpy })
      const agentRadios = agentNodes.filter((n) => n.props?.role === 'radio')
      expect(agentRadios[1]?.props['aria-checked']).toBe(true)
      expect(agentNodes.some((n) => n.props?.children === en.statusReady)).toBe(true)
      expect(
        agentNodes.some(
          (n) =>
            typeof n.props?.children === 'string' &&
            n.props.children.includes('ark.cn-beijing.volces.com/api/plan/v3/images/generations'),
        ),
      ).toBe(true)
    } finally {
      controller.dispose()
    }
  })

  it('registers locale, controller, and bundle slot through Cordis ctx.effect so hot disable/re-enable cleans up cleanly', () => {
    const env = createClientMockEnv({ useSlotsInject: true })
    const effects: Array<() => void> = []
    env.ctx.effect = vi.fn((fn: () => (() => void) | void) => {
      const teardown = fn()
      if (typeof teardown === 'function') effects.push(teardown)
      return () => {
        if (typeof teardown === 'function') teardown()
      }
    })

    // Cordis v4 ignores apply(ctx) return value and disposes via ctx.effect callbacks
    clientEntry.apply(env.ctx)
    expect(env.ctx.effect).toHaveBeenCalledTimes(3)
    expect(env.localeRegistrations).toHaveLength(1)
    expect(env.slotRegistrations).toHaveLength(1)
    expect(env.scopeHolder.listenerCount()).toBeGreaterThan(0)

    // Simulate Cordis fiber teardown on hot disable
    while (effects.length > 0) effects.pop()?.()
    expect(env.localeRegistrations[0]?.disposed).toBe(true)
    expect(env.slotRegistrations[0]?.disposed).toBe(true)
    expect(env.scopeHolder.listenerCount()).toBe(0)
    expect(env.remoteListenerCount('credentials/reference-updated')).toBe(0)
    expect(env.ctxListenerCount('connection/reset')).toBe(0)

    // Simulate Cordis hot re-mount on re-enable
    clientEntry.apply(env.ctx)
    expect(env.localeRegistrations).toHaveLength(2)
    expect(env.localeRegistrations[1]?.disposed).toBe(false)
    expect(env.slotRegistrations).toHaveLength(2)
    expect(env.slotRegistrations[1]?.disposed).toBe(false)

    while (effects.length > 0) effects.pop()?.()
  })
})
