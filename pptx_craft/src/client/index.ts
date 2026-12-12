import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type { PptxCraftConfigValues } from '../types.ts'
import {
  BUNDLE_PACKAGE_NAME,
  HOST_SETTINGS_NS,
  PptxCraftSettingsController,
} from './controller.ts'
import { en, NS, zh, type PptxCraftLocaleKey } from './locales.ts'
import { SettingsView } from './SettingsView.tsx'

export {
  BUNDLE_PACKAGE_NAME,
  HOST_SETTINGS_NS,
  PptxCraftSettingsController,
  isValidCustomBaseUrl,
} from './controller.ts'
export type {
  PptxCraftConfigField,
  PptxCraftCredentialState,
  PptxCraftSettingsFace,
  PptxCraftSettingsField,
  PptxCraftSettingsState,
} from './controller.ts'
export { en, NS, zh, formLabels } from './locales.ts'
export type { PptxCraftLocaleKey } from './locales.ts'
export { SettingsView } from './SettingsView.tsx'
export type { SettingsViewProps } from './SettingsView.tsx'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    pptxCraft: PptxCraftLocaleKey
  }
}

/** Required client services (Cordis v4 array form). */
export const inject = ['slots', 'locale', 'remote', 'remote.credentials', 'configForms']

/** Client Cordis plugin entrypoint registering locales, settings controller, and `plugins.bundle.config` slot. */
export function apply(ctx: ClientContext): () => void {
  const disposers: Array<() => void> = []
  const registerEffect = (fn: () => (() => void) | void): void => {
    if (typeof ctx.effect === 'function') {
      const stop = ctx.effect(() => fn())
      if (typeof stop === 'function') {
        disposers.push(stop)
      }
      return
    }
    const dispose = fn()
    if (typeof dispose === 'function') {
      disposers.push(dispose)
    }
  }

  try {
    registerEffect(() => ctx.locale.register(NS, { zh, en }))

    const scope = ctx.configForms.get<PptxCraftConfigValues>(HOST_SETTINGS_NS)
    const controller = new PptxCraftSettingsController(scope, ctx)
    registerEffect(() => () => {
      controller.dispose()
    })

    const registerBundleSlot = (): (() => void) =>
      ctx.slots.register(
        {
          name: 'plugins.bundle.config',
          key: BUNDLE_PACKAGE_NAME,
          locale: NS,
          inject: () => controller.inject(),
        },
        SettingsView,
      )

    registerEffect(() =>
      typeof ctx.slots.inject === 'function'
        ? ctx.slots.inject('plugins.bundle.config', registerBundleSlot)
        : registerBundleSlot(),
    )
  } catch (error) {
    while (disposers.length > 0) {
      disposers.pop()?.()
    }
    throw error
  }

  let disposed = false
  return () => {
    if (disposed) return
    disposed = true
    while (disposers.length > 0) {
      disposers.pop()?.()
    }
  }
}
