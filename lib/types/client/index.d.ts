import type { Context as ClientContext } from '@deepseek-ai/cordis';
import { type PptxCraftLocaleKey } from './locales.ts';
export { BUNDLE_PACKAGE_NAME, HOST_SETTINGS_NS, PptxCraftSettingsController, isValidCustomBaseUrl, } from './controller.ts';
export type { PptxCraftConfigField, PptxCraftCredentialState, PptxCraftSettingsFace, PptxCraftSettingsField, PptxCraftSettingsState, } from './controller.ts';
export { en, NS, zh, formLabels } from './locales.ts';
export type { PptxCraftLocaleKey } from './locales.ts';
export { SettingsView } from './SettingsView.tsx';
export type { SettingsViewProps } from './SettingsView.tsx';
declare module '@deepseek-ai/dsh-client-ui-slots/client' {
    interface LocaleNamespaceMap {
        pptxCraft: PptxCraftLocaleKey;
    }
}
/** Required client services (Cordis v4 array form). */
export declare const inject: string[];
/** Client Cordis plugin entrypoint registering locales, settings controller, and `plugins.bundle.config` slot. */
export declare function apply(ctx: ClientContext): () => void;
