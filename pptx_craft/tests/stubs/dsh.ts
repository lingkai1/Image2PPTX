// Minimal standalone test doubles for @deepseek-ai/* peer modules so Vitest runs
// without requiring a local deepseek-harness checkout.

export const BUNDLED_SKILL_RANK = 600

export function isSkillName(name: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)
}

export class HarnessError extends Error {
  readonly code: string

  constructor(message: string, code: string, options?: ErrorOptions) {
    super(message, options)
    this.name = new.target.name
    this.code = code
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export class ToolArgsError extends HarnessError {
  readonly violations: string[]

  constructor(violations: string[]) {
    super(violations.join('; '), 'INVALID_ARGS')
    this.violations = violations
  }
}

export class FsError extends HarnessError {}

function makeSchemaNode(type: string, extra: Record<string, unknown> = {}) {
  const node: Record<string, any> = {
    type,
    meta: {} as Record<string, unknown>,
    ...extra,
    default(value: unknown) {
      node.meta.default = value
      return node
    },
    description(text: string) {
      node.meta.description = text
      return node
    },
    role(name: string, extraMeta?: unknown) {
      node.meta.role = name
      if (extraMeta !== undefined) {
        node.meta.extra = extraMeta
      }
      return node
    },
    required(flag = true) {
      node.meta.required = flag
      return node
    },
    hidden(flag = true) {
      node.meta.hidden = flag
      return node
    },
    deprecated() {
      node.meta.deprecated = true
      return node
    },
    volatile() {
      node.meta.volatile = true
      return node
    },
  }
  return node
}

export const Schema = {
  object(dict: Record<string, unknown>) {
    return makeSchemaNode('object', { dict })
  },
  string() {
    return makeSchemaNode('string')
  },
  number() {
    return makeSchemaNode('number')
  },
  boolean() {
    return makeSchemaNode('boolean')
  },
  const(value: unknown) {
    return makeSchemaNode('const', { value })
  },
  union(list: readonly unknown[]) {
    return makeSchemaNode('union', { list })
  },
  array(inner: unknown) {
    return makeSchemaNode('array', { inner })
  },
  any() {
    return makeSchemaNode('any')
  },
}

export default Schema

export function defineTool<T>(definition: T): T {
  return definition
}

export function credentialRef(value: string): string {
  return value
}

export async function resolveCredentialRef(
  ctx: { credentials?: { resolve?: (ref: string) => Promise<{ value: string } | undefined> } },
  ref: string,
): Promise<string | undefined> {
  if (ctx?.credentials) {
    const resolved = await ctx.credentials.resolve?.(ref)
    return resolved?.value || undefined
  }
  const envVal = process.env[ref]
  return envVal || undefined
}

export function normalizeApiKey(
  raw: string,
): { readonly ok: true; readonly value: string } | { readonly ok: false; readonly reason: 'empty' | 'illegalCharacters' } {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { ok: false, reason: 'empty' }
  }
  if (/[\r\n\0]/.test(trimmed)) {
    return { ok: false, reason: 'illegalCharacters' }
  }
  return { ok: true, value: trimmed }
}

export function createSnapshotStore<T>(initialValue: T) {
  let current = initialValue
  const listeners = new Set<() => void>()
  return {
    getSnapshot() {
      return current
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(next: T | ((prev: T) => T)) {
      current = typeof next === 'function' ? (next as (prev: T) => T)(current) : next
      for (const listener of listeners) {
        listener()
      }
    },
  }
}

export interface StubSettingsFieldSpec {
  field: string
  format: (value: unknown) => string
  parse: (text: string) => { kind: 'set'; value: unknown } | { kind: 'clear' } | undefined
}

export interface StubSettingsSecretSpec {
  field: string
  write: (text: string) => Promise<boolean>
}

export interface StubSettingsScopeSnapshot<T> {
  status: 'loading' | 'ready' | 'unavailable'
  value: T | undefined
  base: unknown
  user: unknown
  writable: boolean
  revision: number | undefined
}

export type StubSettingsPathOp =
  | { op: 'set'; path: readonly string[]; value: unknown }
  | { op: 'unset'; path: readonly string[] }

export interface StubSettingsScope<T> {
  getSnapshot(): StubSettingsScopeSnapshot<T>
  subscribe(listener: () => void): () => void
  mutate(ops: readonly StubSettingsPathOp[], expectedRevision?: number): Promise<boolean>
}

export function settingsNumberField(field: string): StubSettingsFieldSpec {
  return {
    field,
    format: (value) => (typeof value === 'number' ? String(value) : ''),
    parse: (text) => {
      const trimmed = text.trim()
      if (trimmed === '') return { kind: 'clear' }
      const parsed = Number(trimmed)
      return Number.isFinite(parsed) ? { kind: 'set', value: parsed } : undefined
    },
  }
}

export function settingsTextField(field: string): StubSettingsFieldSpec {
  return {
    field,
    format: (value) => (typeof value === 'string' ? value : ''),
    parse: (text) => {
      const trimmed = text.trim()
      return trimmed === '' ? { kind: 'clear' } : { kind: 'set', value: trimmed }
    },
  }
}

export class SettingsFormModel<T> {
  private readonly specs: Map<string, StubSettingsFieldSpec>
  private readonly secretSpecs: Map<string, StubSettingsSecretSpec>
  private readonly staged = new Map<string, { text: string; clear: boolean }>()
  private readonly listeners = new Set<() => void>()
  private baseline: StubSettingsScopeSnapshot<T> | undefined
  private readonly unsubscribe: () => void
  private saving = false
  private failed = false

  constructor(
    private readonly scope: StubSettingsScope<T>,
    specs: StubSettingsFieldSpec[],
    secrets: StubSettingsSecretSpec[] = [],
  ) {
    this.specs = new Map(specs.map((spec) => [spec.field, spec]))
    this.secretSpecs = new Map(secrets.map((spec) => [spec.field, spec]))
    this.unsubscribe = scope.subscribe(() => {
      this.publish()
    })
  }

  bind<S>(project: () => S) {
    const store = createSnapshotStore(project())
    this.listeners.add(() => {
      store.set(project())
    })
    return store
  }

  shell() {
    const snapshot = this.scope.getSnapshot()
    const plan = this.plan()
    return {
      available: snapshot.status === 'ready',
      writable: snapshot.writable,
      dirty: plan.length > 0,
      invalid: plan.some((item) => item.run === undefined && item.op === undefined),
      saving: this.saving,
      failed: this.failed,
    }
  }

  field(field: string) {
    const staged = this.staged.get(field)
    if (this.secretSpecs.has(field)) {
      return { text: staged?.text ?? '', overridden: false, invalid: false }
    }
    const spec = this.spec(field)
    if (staged === undefined) {
      return {
        text: spec.format(this.sectionValue(field)),
        overridden: this.stored(field),
        invalid: false,
      }
    }
    const write = staged.clear ? { kind: 'clear' as const } : spec.parse(staged.text)
    return {
      text: staged.text,
      overridden: write?.kind === 'set',
      invalid: write === undefined,
    }
  }

  actions() {
    return {
      edit: (field: string, text: string) => {
        this.stage(field, { text, clear: false })
      },
      resetField: (field: string) => {
        this.stage(field, { text: this.spec(field).format(this.baseValue(field)), clear: true })
      },
      save: () => {
        void this.save()
      },
      discard: () => {
        if (this.staged.size === 0 && !this.failed) return
        this.staged.clear()
        this.baseline = undefined
        this.failed = false
        this.publish()
      },
    }
  }

  async save(): Promise<void> {
    const plan = this.plan()
    if (
      !plan.length ||
      this.saving ||
      !this.scope.getSnapshot().writable ||
      plan.some((item) => item.run === undefined && item.op === undefined)
    ) {
      return
    }
    this.saving = true
    this.failed = false
    this.publish()
    try {
      const ops = plan.flatMap((item) => (item.op === undefined ? [] : [item.op]))
      let landed = !ops.length || (await this.scope.mutate(ops, this.baseline?.revision))
      if (!landed) {
        this.failed = true
        return
      }
      for (const item of plan) {
        if (item.run) {
          landed = (await item.run()) && landed
        }
      }
      if (landed) {
        this.staged.clear()
        this.baseline = undefined
      }
      this.failed = !landed
    } catch {
      this.failed = true
    } finally {
      this.saving = false
      this.publish()
    }
  }

  dispose(): void {
    this.unsubscribe()
    this.listeners.clear()
  }

  private plan() {
    const plan: Array<{ field: string; run?: () => Promise<boolean>; op?: StubSettingsPathOp }> = []
    for (const [field, staged] of this.staged) {
      const secret = this.secretSpecs.get(field)
      if (secret !== undefined) {
        const value = staged.text.trim()
        if (value !== '') {
          plan.push({ field, run: () => secret.write(value) })
        }
        continue
      }
      const spec = this.spec(field)
      if (staged.clear) {
        if (this.stored(field)) {
          plan.push({ field, op: { op: 'unset', path: [field] } })
        }
        continue
      }
      if (staged.text === spec.format(this.sectionValue(field))) continue
      const write = spec.parse(staged.text)
      if (write === undefined) {
        plan.push({ field })
      } else if (write.kind === 'clear') {
        plan.push({ field, op: { op: 'unset', path: [field] } })
      } else {
        plan.push({ field, op: { op: 'set', path: [field], value: write.value } })
      }
    }
    return plan
  }

  private stage(field: string, edit: { text: string; clear: boolean }) {
    this.baseline ??= this.scope.getSnapshot()
    this.staged.set(field, edit)
    this.failed = false
    this.publish()
  }

  private spec(field: string): StubSettingsFieldSpec {
    const spec = this.specs.get(field)
    if (!spec) throw new Error(`plugin card has no field ${field}`)
    return spec
  }

  private sectionValue(field: string): unknown {
    return (this.scope.getSnapshot().value as Record<string, unknown> | undefined)?.[field]
  }

  private baseValue(field: string): unknown {
    return (this.scope.getSnapshot().base as Record<string, unknown> | undefined)?.[field]
  }

  private stored(field: string): boolean {
    const user = this.scope.getSnapshot().user as Record<string, unknown> | undefined
    return user !== undefined && Object.hasOwn(user, field)
  }

  private publish(): void {
    for (const listener of this.listeners) {
      listener()
    }
  }
}

export const SettingsForm = (props: Record<string, any>) => ({ type: 'SettingsForm', props })
export const SettingsValueField = (props: Record<string, any>) => ({ type: 'SettingsValueField', props })
export const SettingsSecretField = (props: Record<string, any>) => ({ type: 'SettingsSecretField', props })
export const Button = (props: Record<string, any>) => ({ type: 'Button', props })
export const Tag = (props: Record<string, any>) => ({ type: 'Tag', props })
