import type { Context as ClientContext } from '@deepseek-ai/cordis';
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client';
import { type SnapshotStore } from '@deepseek-ai/dsh-client-store';
import { type SettingsFieldState, type SettingsFormActions, type SettingsFormShell } from '@deepseek-ai/dsh-client-ui-primitives/client';
import { type ChannelMode, type PptxCraftConfigValues } from '../types.ts';
export declare const HOST_SETTINGS_NS = "pptx-craft";
export declare const BUNDLE_PACKAGE_NAME = "pptx_craft";
declare const SECRET_FIELD = "apiKey";
export type PptxCraftConfigField = keyof PptxCraftConfigValues;
export type PptxCraftSettingsField = PptxCraftConfigField | typeof SECRET_FIELD;
export interface PptxCraftCredentialState extends SettingsFieldState {
    readonly ref: string;
    readonly configured: boolean;
    readonly writable: boolean;
    readonly source?: string;
    readonly masked?: string;
    readonly loading: boolean;
    readonly clearing: boolean;
    readonly clearFailed: boolean;
    readonly describeError?: string;
}
export interface PptxCraftSettingsState extends SettingsFormShell {
    readonly channel: ChannelMode;
    readonly channelField: SettingsFieldState;
    readonly standardModel: SettingsFieldState;
    readonly agentPlanModel: SettingsFieldState;
    readonly customBaseUrl: SettingsFieldState;
    readonly customModel: SettingsFieldState;
    readonly credential: PptxCraftCredentialState;
}
export interface PptxCraftSettingsFace extends Pick<SettingsFormActions, 'save' | 'discard'> {
    readonly hooks: {
        readonly pptxCraftSettings: SnapshotStore<PptxCraftSettingsState>;
    };
    readonly selectChannel: (channel: ChannelMode) => void;
    readonly edit: (field: PptxCraftSettingsField, text: string) => void;
    readonly resetField: (field: PptxCraftConfigField) => void;
    readonly clearCredential: () => Promise<void>;
}
/** Validate custom endpoint base URL using the same http(s) and credential-free rules as Host config. */
export declare function isValidCustomBaseUrl(raw: string): boolean;
/**
 * Staged settings and credential controller for the `pptx_craft` `plugins.bundle.config` view.
 *
 * Ordinary config fields (`channel`, model names, `customBaseUrl`) stage through `SettingsFormModel`
 * over `ctx.configForms.get('pptx-craft')`. Credentials stay write-only via `ctx.remote.credentials`
 * and never enter config mutations or UI plaintext state.
 */
export declare class PptxCraftSettingsController {
    private readonly scope;
    private readonly ctx;
    private readonly form;
    private readonly store;
    private readonly unsubscribe;
    private credential;
    private credentialDraft;
    private savingRef;
    private readSequence;
    private droppingDraft;
    private disposed;
    constructor(scope: ConfigForm<PptxCraftConfigValues>, ctx: ClientContext);
    getSnapshot(): PptxCraftSettingsState;
    subscribe(listener: () => void): () => void;
    selectChannel(channel: ChannelMode): void;
    edit(field: PptxCraftSettingsField, text: string): void;
    resetField(field: PptxCraftConfigField): void;
    save(): Promise<void>;
    discard(): void;
    clearCredential(): Promise<void>;
    refreshCredential(ref: string): void;
    inject(): PptxCraftSettingsFace;
    dispose(): void;
    private activeChannel;
    private activeRef;
    private onFormOrScopeChange;
    private dropKeyDraft;
    private readCredential;
    private writeKey;
    private projection;
    private publish;
}
export {};
