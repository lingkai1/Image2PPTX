declare module '*.module.css' {
  const classes: Readonly<Record<string, string>>
  export default classes
}

declare module '@deepseek-ai/cordis' {
  export interface Volatile<T> {
    get(): T
  }

  export type Inject<M = Record<string, any>> =
    | (keyof M)[]
    | {
        [K in keyof M]?: M[K]
      }
    | {
        readonly required?: readonly string[]
        readonly optional?: readonly string[]
      }

  export interface Events {
    'connection/reset'(): void
    'credentials/reference-updated'(ref: import('@deepseek-ai/dsh-credentials').CredentialRef): void
  }

  export interface Context {
    on<K extends keyof Events>(name: K, listener: Events[K]): () => boolean
    on(event: string, listener: (...args: any[]) => any): () => void
    effect(callback: () => (() => void) | void): () => void
    skills: import('@deepseek-ai/dsh-skill').SkillRegistry
    tools: import('@deepseek-ai/dsh-tools').ToolsService
    fs: import('@deepseek-ai/dsh-fs').FileSystem
    credentials?: import('@deepseek-ai/dsh-credentials').CredentialProvider
    slots: import('@deepseek-ai/dsh-client-ui-slots/client').SlotsService
    configForms: import('@deepseek-ai/dsh-client-ui-settings/client').ConfigFormsService
    locale: import('@deepseek-ai/dsh-client-locale/client').LocaleService
    remote: import('@deepseek-ai/dsh-api-remotes/client').RemoteService
  }

  export class Service {
    protected readonly ctx: Context
    constructor(ctx: Context, name?: string, immediate?: boolean)
  }
}

declare module '@deepseek-ai/schemastery' {
  import type { Volatile } from '@deepseek-ai/cordis'

  type SchemaMode = 'plain' | 'defined' | 'volatile' | 'volatile-defined'
  type SetRequired<M extends SchemaMode, R extends boolean> = M extends 'volatile' | 'volatile-defined'
    ? R extends true
      ? 'volatile-defined'
      : 'volatile'
    : R extends true
      ? 'defined'
      : 'plain'
  type SchemaOutput<T, M extends SchemaMode> = M extends 'volatile'
    ? Volatile<T | undefined>
    : M extends 'volatile-defined'
      ? Volatile<T>
      : T

  export interface Schema<S = any, T = S, Mode extends SchemaMode = 'plain'> {
    default(value: T | Partial<S>): Schema<S, T, SetRequired<Mode, true>>
    description(text: string): Schema<S, T, Mode>
    role(name: string, extra?: any): Schema<S, T, Mode>
    required<R extends boolean = true>(isRequired?: R): Schema<S, T, SetRequired<Mode, R>>
    hidden(isHidden?: boolean): Schema<S, T, Mode>
    deprecated(): Schema<S, T, Mode>
    volatile(): Schema<
      S,
      T,
      Mode extends 'defined' | 'volatile-defined' ? 'volatile-defined' : 'volatile'
    >
    (data?: S | null): SchemaOutput<T, Mode>
    readonly type?: string
    readonly dict?: Record<string, Schema<any, any, any>>
    readonly list?: Schema<any, any, any>[]
    readonly meta?: Record<string, unknown>
  }

  export interface SchemaConstructor {
    object<T extends Record<string, Schema<any, any, any>>>(
      dict: T,
    ): Schema<
      { [K in keyof T]?: T[K] extends Schema<infer S, any, any> ? S : never },
      {
        [K in keyof T]: T[K] extends Schema<any, infer O, infer M>
          ? SchemaOutput<O, M>
          : never
      }
    >
    string(): Schema<string>
    number(): Schema<number>
    boolean(): Schema<boolean>
    const<const T extends string | number | boolean>(value: T): Schema<T>
    union<const T extends readonly (Schema<any, any, any> | string | number | boolean)[]>(
      list: T,
    ): Schema<
      T[number] extends infer Item
        ? Item extends Schema<infer S, any, any>
          ? S
          : Item
        : never
    >
    array<T>(inner: Schema<T>): Schema<T[]>
    any(): Schema<any>
  }

  export const Schema: SchemaConstructor
  export default Schema
}

declare module '@deepseek-ai/dsh-error' {
  export class HarnessError extends Error {
    readonly code: string
    constructor(message: string, code: string, options?: ErrorOptions)
  }

  export function errorMessage(error: unknown): string
}

declare module '@deepseek-ai/dsh-skill' {
  export const BUNDLED_SKILL_RANK = 600

  export function isSkillName(name: string): boolean

  export type SkillSource =
    | 'project-dsh'
    | 'project-agents'
    | 'runtime'
    | 'user-dsh'
    | 'user-agents'
    | 'custom'
    | 'bundled'
    | (string & {})

  export interface SkillInvocationPolicy {
    readonly modelInvocable: boolean
    readonly userInvocable: boolean
  }

  export type SkillResourceBase =
    | { readonly kind: 'directory'; readonly path: string }
    | { readonly kind: 'url'; readonly url: string }
    | { readonly kind: 'opaque'; readonly description: string }

  export interface SkillSummary {
    readonly path?: string
    readonly name: string
    readonly description: string
    readonly whenToUse?: string
    readonly invocation: SkillInvocationPolicy
    readonly source: SkillSource
    readonly provider: string
    readonly resourceBase?: SkillResourceBase
  }

  export interface SkillCandidate extends SkillSummary {
    readonly rank: number
    readonly locator: unknown
    readonly metadata?: Readonly<Record<string, unknown>>
  }

  export interface SkillDefinition extends SkillSummary {
    readonly content: string
    readonly metadata?: Readonly<Record<string, unknown>>
  }

  export interface SkillLookupOptions {
    readonly cwd?: string | undefined
    readonly environment?: string | undefined
    readonly signal?: AbortSignal | undefined
  }

  export interface SkillProviderObservation {
    readonly candidates: readonly SkillCandidate[]
    readonly complete: boolean
  }

  export interface SkillProviderControl {
    readonly signal: AbortSignal
    readonly invalidate: () => void
  }

  export interface SkillProvider {
    readonly name: string
    readonly list: (
      options: SkillLookupOptions,
    ) => Promise<readonly SkillCandidate[] | SkillProviderObservation>
    readonly get: (
      candidate: SkillCandidate,
      options: SkillLookupOptions,
    ) => Promise<SkillDefinition | undefined>
  }

  export interface SkillRegistry {
    registerProvider(
      create: (control: SkillProviderControl) => SkillProvider,
    ): () => void
  }
}

declare module '@deepseek-ai/dsh-tools' {
  import type { HarnessError } from '@deepseek-ai/dsh-error'

  export type JsonValue =
    | string
    | number
    | boolean
    | null
    | JsonValue[]
    | { [key: string]: JsonValue }

  export class ToolArgsError extends HarnessError {
    readonly violations: string[]
    constructor(violations: string[])
  }

  export interface ToolRunContext {
    readonly signal: AbortSignal
    readonly [key: string]: unknown
  }

  export interface TextBlock {
    type: 'text'
    text: string
  }

  export type ContentBlock = TextBlock

  export interface ValueSchemaAnnotations {
    description?: string
    title?: string
    default?: JsonValue
    examples?: JsonValue
  }

  export interface StringValueSchemaSpec extends ValueSchemaAnnotations {
    type: 'string'
    enum?: readonly string[]
    const?: string
  }

  export interface NumberValueSchemaSpec extends ValueSchemaAnnotations {
    type: 'number'
    enum?: readonly number[]
    const?: number
  }

  export interface IntegerValueSchemaSpec extends ValueSchemaAnnotations {
    type: 'integer'
    enum?: readonly number[]
    const?: number
  }

  export interface BooleanValueSchemaSpec extends ValueSchemaAnnotations {
    type: 'boolean'
    enum?: readonly boolean[]
    const?: boolean
  }

  export interface NullValueSchemaSpec extends ValueSchemaAnnotations {
    type: 'null'
    enum?: readonly null[]
    const?: null
  }

  export interface ArrayValueSchemaSpec extends ValueSchemaAnnotations {
    type: 'array'
    items?: ValueSchemaSpec
  }

  export interface ObjectValueSchemaSpec extends ValueSchemaAnnotations {
    type: 'object'
    properties?: ParameterSchemaSpec
    additionalProperties: boolean
  }

  export interface JsonValueSchemaSpec extends ValueSchemaAnnotations {
    type: 'json'
  }

  export interface OneOfValueSchemaSpec extends ValueSchemaAnnotations {
    oneOf: readonly [ValueSchemaSpec, ValueSchemaSpec, ...ValueSchemaSpec[]]
  }

  export type ValueSchemaSpec =
    | StringValueSchemaSpec
    | NumberValueSchemaSpec
    | IntegerValueSchemaSpec
    | BooleanValueSchemaSpec
    | NullValueSchemaSpec
    | ArrayValueSchemaSpec
    | ObjectValueSchemaSpec
    | JsonValueSchemaSpec
    | OneOfValueSchemaSpec

  export type ParameterPropertySpec = ValueSchemaSpec & {
    required?: true
  }

  export type ParameterSchemaSpec = {
    [key: string]: ParameterPropertySpec
    [key: symbol]: never
  }

  type Simplify<T> = { [K in keyof T]: T[K] } & {}
  type StringKeyOf<S> = Extract<keyof S, string>
  type RequiredKeys<S> = {
    [K in StringKeyOf<S>]: S[K] extends { required: true } ? K : never
  }[StringKeyOf<S>]
  type InferProperty<P, Depth extends unknown[]> = InferValueAt<P, Depth>
  type InferProperties<S, Depth extends unknown[]> = Simplify<
    { [K in RequiredKeys<S>]: InferProperty<S[K], Depth> } & {
      [K in Exclude<StringKeyOf<S>, RequiredKeys<S>>]?: InferProperty<S[K], Depth>
    }
  >
  type InferObject<S extends { additionalProperties: boolean }, Depth extends unknown[]> =
    S extends { properties: infer P }
      ? S['additionalProperties'] extends true
        ? InferProperties<P, Depth> & Record<string, JsonValue>
        : InferProperties<P, Depth>
      : S['additionalProperties'] extends true
        ? Record<string, JsonValue>
        : Record<string, never>
  type InferScalar<S, Fallback> = S extends { const: infer C }
    ? C
    : S extends { enum: readonly (infer E)[] }
      ? E
      : Fallback
  type NextInferenceDepth<Depth extends unknown[]> = [unknown, ...Depth]
  type InferValueAt<S, Depth extends unknown[]> = Depth['length'] extends 16
    ? JsonValue
    : S extends { type: 'string' }
      ? InferScalar<S, string>
      : S extends { type: 'number' | 'integer' }
        ? InferScalar<S, number>
        : S extends { type: 'boolean' }
          ? InferScalar<S, boolean>
          : S extends { type: 'null' }
            ? null
            : S extends { type: 'array' }
              ? S extends { items: infer I }
                ? InferValueAt<I, NextInferenceDepth<Depth>>[]
                : JsonValue[]
              : S extends { type: 'object'; additionalProperties: boolean }
                ? InferObject<S, NextInferenceDepth<Depth>>
                : S extends { type: 'json' }
                  ? JsonValue
                  : S extends { oneOf: readonly unknown[] }
                    ? InferValueAt<S['oneOf'][number], NextInferenceDepth<Depth>>
                    : never

  export type InferValue<S> = InferValueAt<S, []>
  export type InferArgs<S> = InferProperties<S, []>

  export interface ToolDefinition {
    readonly name: string
    readonly description: string
    readonly parameters: unknown
    readonly output: {
      readonly schema: unknown
      render(args: unknown, value: JsonValue): ContentBlock[]
      presentationMeta?(args: unknown, value: JsonValue): JsonValue
    }
    readonly timeoutMs?: number
    execute(args: unknown, exec: ToolRunContext): Promise<unknown>
  }

  export interface DefineToolOptions<S extends ParameterSchemaSpec, O extends ValueSchemaSpec> {
    readonly name: string
    readonly description: string
    readonly parameters: S
    readonly output: {
      readonly schema: O
      render(args: InferArgs<S>, value: InferValue<NoInfer<O>>): ContentBlock[]
      presentationMeta?(args: InferArgs<S>, value: InferValue<NoInfer<O>>): JsonValue
    }
    readonly deferLoading?: true
    readonly timeoutMs?: number
    isConcurrencySafe?(args: InferArgs<S>): boolean
    execute(args: InferArgs<S>, exec: ToolRunContext): Promise<InferValue<NoInfer<O>>>
  }

  export function defineTool<const S extends ParameterSchemaSpec, const O extends ValueSchemaSpec>(
    options: DefineToolOptions<S, O>,
  ): ToolDefinition

  export interface ToolsService {
    register(tool: ToolDefinition): () => void
  }
}

declare module '@deepseek-ai/dsh-fs' {
  import type { HarnessError } from '@deepseek-ai/dsh-error'

  export type FsTargetKey = string & { readonly __fsTargetKeyBrand?: unique symbol }
  export type FsVersion = string & { readonly __fsVersionBrand?: unique symbol }

  export interface FsTarget {
    targetKey: FsTargetKey
    displayPath: string
  }

  export interface FsInfo {
    version: FsVersion
    type: 'file' | 'directory' | 'other'
    size?: number
  }

  export type FsWriteIntent =
    | { kind: 'createIfAbsent' }
    | { kind: 'replaceIfVersion'; version: FsVersion }

  export interface FsWriteBytesOutcome {
    operation: 'create' | 'update'
    version: FsVersion
  }

  export class FsError extends HarnessError {
    readonly code: string
    constructor(message: string, code: string, options?: ErrorOptions)
  }

  export interface FileSystem {
    resolve(
      path: string,
      opts?: { cwd?: string; signal?: AbortSignal },
    ): Promise<FsTarget>
    processPath(target: FsTarget): string
    stat(target: FsTarget, signal?: AbortSignal): Promise<FsInfo | undefined>
    readText(target: FsTarget, signal?: AbortSignal): Promise<string>
    readBytes(
      target: FsTarget,
      signal: AbortSignal | undefined,
      maxBytes: number,
    ): Promise<Uint8Array>
    writeBytes(
      target: FsTarget,
      data: Uint8Array,
      expected?: FsWriteIntent,
      signal?: AbortSignal,
    ): Promise<FsWriteBytesOutcome>
  }
}

declare module '@deepseek-ai/dsh-credentials' {
  import type { Context } from '@deepseek-ai/cordis'

  export type CredentialRef = string & { readonly __credentialRefBrand?: unique symbol }

  export type ApiKeyRejection = 'empty' | 'illegalCharacters'

  export type ApiKeyCheck =
    | { readonly ok: true; readonly value: string }
    | { readonly ok: false; readonly reason: ApiKeyRejection }

  export interface ResolvedCredential {
    value: string
    source: string
  }

  export interface CredentialInfo {
    configured: boolean
    source?: string
    writable: boolean
    masked?: string
  }

  export interface CredentialProvider {
    resolve(ref: CredentialRef): Promise<ResolvedCredential | undefined>
    describe(ref: CredentialRef): Promise<CredentialInfo>
    set(ref: CredentialRef, value: string): Promise<void>
    unset(ref: CredentialRef): Promise<void>
  }

  export function credentialRef(value: string): CredentialRef
  export function resolveCredentialRef(
    ctx: Context,
    ref: CredentialRef,
  ): Promise<string | undefined>
  export function normalizeApiKey(raw: string): ApiKeyCheck
}

declare module '@deepseek-ai/dsh-client-store' {
  export interface HostObservable<T> {
    getSnapshot(): T
    subscribe(listener: () => void): () => void
  }

  export interface SnapshotStore<T> extends HostObservable<T> {
    set(next: T | ((prev: T) => T)): void
  }

  export function createSnapshotStore<T>(initialValue: T): SnapshotStore<T>
}

declare module '@deepseek-ai/dsh-client-ui-primitives' {
  import type { ButtonHTMLAttributes, ComponentType, ReactNode } from 'react'
  import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'

  export interface SettingsFormLabels {
    unavailable: string
    readOnly: string
    saveFailed: string
    save: string
    saving: string
  }

  export interface SettingsFormScopeSnapshot<T> {
    status: 'loading' | 'ready' | 'unavailable'
    value: T | undefined
    base: unknown
    user: unknown
    writable: boolean
    revision: number | undefined
  }

  export type SettingsFormPathOp =
    | { op: 'set'; path: readonly string[]; value: unknown }
    | { op: 'unset'; path: readonly string[] }

  export interface SettingsFormScope<T> {
    getSnapshot(): SettingsFormScopeSnapshot<T>
    subscribe(listener: () => void): () => void
    mutate(ops: readonly SettingsFormPathOp[], expectedRevision?: number): Promise<boolean>
  }

  export type SettingsFieldWrite =
    | { kind: 'set'; value: unknown }
    | { kind: 'clear' }

  export interface SettingsFieldSpec {
    field: string
    format: (value: unknown) => string
    parse: (text: string) => SettingsFieldWrite | undefined
  }

  export interface SettingsSecretSpec {
    field: string
    write: (text: string) => Promise<boolean>
  }

  export interface SettingsFieldState {
    text: string
    overridden: boolean
    invalid: boolean
  }

  export interface SettingsFormShell {
    available: boolean
    writable: boolean
    dirty: boolean
    invalid: boolean
    saving: boolean
    failed: boolean
  }

  export interface SettingsFormActions {
    edit: (field: string, text: string) => void
    resetField: (field: string) => void
    save: () => void
    discard: () => void
  }

  export interface SettingsFormProps {
    labels: SettingsFormLabels
    state: SettingsFormShell
    onSave: () => void
    onDiscard: () => void
    children: ReactNode
  }

  export interface SettingsFieldProps {
    id: string
    label: string
    hint: string
    text: string
    overridden: boolean
    invalid: boolean
    overriddenLabel: string
    resetLabel: string
    invalidLabel: string
    disabled: boolean
    onEdit: (text: string) => void
    onReset: () => void
  }

  export type SettingsValueFieldProps = Omit<SettingsFieldProps, 'hint'> & {
    hint?: string
    help?: { label: string; content: ReactNode }
    numeric?: boolean
    placeholder?: string
  }

  export type SettingsSecretFieldProps = Pick<
    SettingsFieldProps,
    'id' | 'label' | 'hint' | 'text' | 'disabled' | 'onEdit'
  > & {
    configured: boolean
    stateLabel: string
  }

  export type ButtonVariant = 'primary' | 'ghost' | 'outline' | 'toolbar'

  export type ButtonProps = {
    variant?: ButtonVariant
    size?: 'md' | 'sm'
    icon?: ReactNode
    className?: string | undefined
    children?: ReactNode
  } & ButtonHTMLAttributes<HTMLButtonElement>

  export type TagTone =
    | 'outline'
    | 'solid'
    | 'neutral'
    | 'quiet'
    | 'success'
    | 'info'
    | 'warning'
    | 'danger'

  export interface TagProps {
    tone?: TagTone
    className?: string | undefined
    children?: ReactNode
  }

  export class SettingsFormModel<T = Record<string, any>> {
    constructor(
      scope: SettingsFormScope<T>,
      specs: SettingsFieldSpec[],
      secrets?: SettingsSecretSpec[],
    )
    bind<S>(project: () => S): SnapshotStore<S>
    shell(): SettingsFormShell
    field(field: string): SettingsFieldState
    actions(): SettingsFormActions
    save(): Promise<void>
    dispose(): void
  }

  export function settingsNumberField(field: string): SettingsFieldSpec
  export function settingsTextField(field: string): SettingsFieldSpec

  export const SettingsForm: ComponentType<SettingsFormProps>
  export const SettingsValueField: ComponentType<SettingsValueFieldProps>
  export const SettingsSecretField: ComponentType<SettingsSecretFieldProps>
  export const Button: ComponentType<ButtonProps>
  export const Tag: ComponentType<TagProps>
}

declare module '@deepseek-ai/dsh-client-ui-primitives/client' {
  export {
    SettingsForm,
    SettingsFormModel,
    SettingsValueField,
    SettingsSecretField,
    Button,
    Tag,
    settingsNumberField,
    settingsTextField,
  } from '@deepseek-ai/dsh-client-ui-primitives'
  export type {
    ButtonProps,
    ButtonVariant,
    SettingsFieldProps,
    SettingsFieldSpec,
    SettingsFieldState,
    SettingsFieldWrite,
    SettingsFormActions,
    SettingsFormLabels,
    SettingsFormPathOp,
    SettingsFormProps,
    SettingsFormScope,
    SettingsFormScopeSnapshot,
    SettingsFormShell,
    SettingsSecretFieldProps,
    SettingsSecretSpec,
    SettingsValueFieldProps,
    TagProps,
    TagTone,
  } from '@deepseek-ai/dsh-client-ui-primitives'
}

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  import type { HostObservable } from '@deepseek-ai/dsh-client-store'

  export interface SlotMap {
    'plugins.bundle.config': {
      kind: 'keyed'
      scope: 'root'
      owner: import('@deepseek-ai/dsh-client-ui-plugin-manager/client').PluginConfigViewProps
    }
  }
  export interface LocaleNamespaceMap {}

  export type Translate<K extends string = string> = (
    key: K,
    params?: Record<string, unknown>,
  ) => string

  export type PropsLocale<N> = N extends keyof LocaleNamespaceMap & string
    ? { t: Translate<LocaleNamespaceMap[N] & string> }
    : object

  export type SnapshotSelectorHook<T> = {
    (): T
    <Selected>(selector: (value: T) => Selected, equal?: (left: Selected, right: Selected) => boolean): Selected
  }

  export type InjectFace<I extends object> = I extends { hooks: infer HS extends Record<string, HostObservable<any>> }
    ? Omit<I, 'hooks'> & {
        [N in keyof HS & string as `use${Capitalize<N>}`]: SnapshotSelectorHook<
          HS[N] extends HostObservable<infer T> ? T : never
        >
      }
    : I

  export type PropsRuntime<K extends string = string> = K extends keyof SlotMap
    ? SlotMap[K] extends { owner: infer O extends object }
      ? O
      : object
    : object

  export interface SlotRegistration {
    name: string
    key?: string
    id?: string
    order?: number
    label?: string | (() => string)
    locale?: string
    inject?: (...args: any[]) => object
  }

  export interface SlotsService {
    register(slot: SlotRegistration, component?: any): () => void
    inject?(key: string, callback: () => (() => void) | Iterable<() => void>): () => void
  }
}

declare module '@deepseek-ai/dsh-client-ui-settings/client' {
  import type {
    SettingsFormPathOp,
    SettingsFormScope,
    SettingsFormScopeSnapshot,
  } from '@deepseek-ai/dsh-client-ui-primitives/client'

  export type ConfigFormSnapshot<T = Record<string, any>> = SettingsFormScopeSnapshot<T>

  export interface ConfigForm<T = Record<string, any>> extends SettingsFormScope<T> {
    mutate(ops: readonly SettingsFormPathOp[], expectedRevision?: number): Promise<boolean>
    set(field: string, value: unknown): Promise<boolean>
    unset(field: string): Promise<boolean>
  }

  export type ConfigFormHandle<T = Record<string, any>> = ConfigForm<T>

  export interface ConfigFormsService {
    get<T = Record<string, any>>(entryId: string): ConfigForm<T>
    whileServed?(namespaces: readonly string[], register: (served: ReadonlySet<string>) => () => void): () => void
  }
}

declare module '@deepseek-ai/dsh-client-ui-plugin-manager/client' {
  export interface PluginConfigViewProps {
    readonly view: 'summary' | 'page'
  }
}

declare module '@deepseek-ai/dsh-client-locale/client' {
  export interface LocaleService {
    register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void
    bind?(namespace: string): (key: string, params?: Record<string, unknown>) => string
    resolveText?(text: string | Record<string, string>): string
  }
}

declare module '@deepseek-ai/dsh-api-remotes/client' {
  export interface RemoteErrorLike {
    readonly code: string
    readonly message: string
    readonly details?: Record<string, unknown>
  }

  export type RemoteResult<T> =
    | { readonly ok: true; readonly value: T }
    | { readonly ok: false; readonly error: RemoteErrorLike }

  export type SettingsPathOpView =
    | { readonly op: 'set'; readonly path: readonly string[]; readonly value: unknown }
    | { readonly op: 'unset'; readonly path: readonly string[] }

  export interface RemoteCredentialStatus {
    ref?: string
    configured: boolean
    writable: boolean
    source?: string
    masked?: string
  }

  export type RemoteCredentialDescribeResult = RemoteResult<Record<string, RemoteCredentialStatus>>

  export interface RemoteCredentialsApi {
    describe(refs: string[]): Promise<RemoteCredentialDescribeResult>
    set(ref: string, value: string): Promise<RemoteResult<void>>
    unset(ref: string): Promise<RemoteResult<void>>
  }

  export interface RemoteService {
    credentials: RemoteCredentialsApi
    $on(event: 'credentials/reference-updated', listener: (ref: string) => void): () => void
    $on(event: string, listener: (...args: any[]) => void): () => void
  }
}
