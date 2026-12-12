import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client';
import type { PptxCraftSettingsFace } from './controller.ts';
import { NS } from './locales.ts';
export type SettingsViewProps = PropsRuntime<'plugins.bundle.config'> & PropsLocale<typeof NS> & InjectFace<PptxCraftSettingsFace>;
export declare function SettingsView(props: SettingsViewProps): string | import("react").JSX.Element;
