// Module-scoped Cordis augmentations so client-only services and events resolve
// on Context/Events even when @deepseek-ai/cordis is installed in node_modules.
declare module '@deepseek-ai/cordis' {
  interface Context {
    slots: import('@deepseek-ai/dsh-client-ui-slots/client').SlotsService
    configForms: import('@deepseek-ai/dsh-client-ui-settings/client').ConfigFormsService
    locale: import('@deepseek-ai/dsh-client-locale/client').LocaleService
    remote: import('@deepseek-ai/dsh-api-remotes/client').RemoteService
  }

  interface Events {
    'connection/reset'(): void
  }
}

export {}
