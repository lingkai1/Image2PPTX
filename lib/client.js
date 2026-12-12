window.__ModuleLoader__.load({id:"pptx_craft",factory:require=>{"use strict";var module={exports:{}};var exports=module.exports;Object.defineProperty(exports,Symbol.toStringTag,{value:`Module`});var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.ts
var index_exports = {};
__export(index_exports, {
  BUNDLE_PACKAGE_NAME: () => BUNDLE_PACKAGE_NAME,
  HOST_SETTINGS_NS: () => HOST_SETTINGS_NS,
  NS: () => NS,
  PptxCraftSettingsController: () => PptxCraftSettingsController,
  SettingsView: () => SettingsView,
  apply: () => apply,
  en: () => en,
  formLabels: () => formLabels,
  inject: () => inject,
  isValidCustomBaseUrl: () => isValidCustomBaseUrl,
  zh: () => zh
});
module.exports = __toCommonJS(index_exports);

// src/client/controller.ts
var import_dsh_client_store = require("@deepseek-ai/dsh-client-store");
var import_client = require("@deepseek-ai/dsh-client-ui-primitives");

// src/types.ts
var MAX_REFERENCE_IMAGE_BYTES = 15 * 1024 * 1024;
var CHANNEL_DEFAULTS = {
  "ark-standard": {
    url: "https://ark.cn-beijing.volces.com/api/v3/images/generations",
    model: "doubao-seedream-5-5-261028"
  },
  "ark-agent-plan": {
    url: "https://ark.cn-beijing.volces.com/api/plan/v3/images/generations",
    model: "doubao-seedream-5.5"
  },
  custom: {
    url: "",
    model: ""
  }
};
var CHANNEL_CREDENTIAL_REFS = {
  "ark-standard": "ARK_API_KEY",
  "ark-agent-plan": "ARK_AGENT_API_KEY",
  custom: "PPTX_CRAFT_API_KEY"
};

// src/client/controller.ts
var HOST_SETTINGS_NS = "pptx-craft";
var BUNDLE_PACKAGE_NAME = "pptx_craft";
var SECRET_FIELD = "apiKey";
var CHANNELS = ["ark-standard", "ark-agent-plan", "custom"];
var LEGAL_API_KEY_PATTERN = /^[\x21-\x7E]+$/;
function isChannelMode(value) {
  return CHANNELS.includes(value);
}
function isValidCustomBaseUrl(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}
function isValidApiKeyDraft(raw) {
  const trimmed = raw.trim();
  return trimmed === "" || LEGAL_API_KEY_PATTERN.test(trimmed);
}
var PptxCraftSettingsController = class {
  constructor(scope, ctx) {
    this.scope = scope;
    this.ctx = ctx;
    this.form = new import_client.SettingsFormModel(
      scope,
      [
        {
          ...(0, import_client.settingsTextField)("channel"),
          parse: (text) => {
            const trimmed = text.trim();
            if (trimmed === "") return { kind: "clear" };
            return isChannelMode(trimmed) ? { kind: "set", value: trimmed } : void 0;
          }
        },
        (0, import_client.settingsTextField)("standardModel"),
        (0, import_client.settingsTextField)("agentPlanModel"),
        (0, import_client.settingsTextField)("customBaseUrl"),
        (0, import_client.settingsTextField)("customModel")
      ],
      [{ field: SECRET_FIELD, write: (text) => this.writeKey(text) }]
    );
    const initialRef = CHANNEL_CREDENTIAL_REFS[this.activeChannel()];
    this.credential = {
      ref: initialRef,
      configured: false,
      writable: true,
      loading: true,
      clearing: false,
      clearFailed: false
    };
    this.credentialDraft = { ref: initialRef, text: "" };
    this.savingRef = initialRef;
    this.store = (0, import_dsh_client_store.createSnapshotStore)(this.projection());
    const formShellStore = this.form.bind(() => this.form.shell());
    this.unsubscribe.push(
      formShellStore.subscribe(() => {
        this.onFormOrScopeChange();
      })
    );
    if (typeof ctx.remote?.$on === "function") {
      this.unsubscribe.push(
        ctx.remote.$on("credentials/reference-updated", (ref) => {
          this.refreshCredential(ref);
        })
      );
    }
    if (typeof ctx.on === "function") {
      this.unsubscribe.push(
        ctx.on("connection/reset", () => {
          void this.readCredential(this.activeRef());
        })
      );
    }
    void this.readCredential(initialRef);
  }
  form;
  store;
  unsubscribe = [];
  credential;
  credentialDraft;
  savingRef;
  readSequence = 0;
  droppingDraft = false;
  disposed = false;
  getSnapshot() {
    return this.store.getSnapshot();
  }
  subscribe(listener) {
    return this.store.subscribe(listener);
  }
  selectChannel(channel) {
    if (this.disposed) return;
    const composed = this.scope.getSnapshot().base?.channel;
    if (composed === channel) {
      this.form.actions().resetField("channel");
    } else {
      this.form.actions().edit("channel", channel);
    }
  }
  edit(field, text) {
    if (this.disposed) return;
    if (field === SECRET_FIELD) {
      if (!this.credential.writable) return;
      const ref = this.activeRef();
      this.credential = { ...this.credential, clearFailed: false };
      this.credentialDraft = { ref, text };
      this.form.actions().edit(SECRET_FIELD, text);
      return;
    }
    if (field === "channel") {
      const trimmed = text.trim();
      if (isChannelMode(trimmed)) {
        this.selectChannel(trimmed);
      } else {
        this.form.actions().edit("channel", text);
      }
      return;
    }
    this.form.actions().edit(field, text);
  }
  resetField(field) {
    if (this.disposed) return;
    this.form.actions().resetField(field);
  }
  async save() {
    if (this.disposed) return;
    const state = this.projection();
    if (!state.available || state.invalid || state.saving) return;
    this.savingRef = this.credentialDraft.ref;
    await this.form.save();
    if (!this.disposed && this.form.field(SECRET_FIELD).text === "") {
      this.credentialDraft = { ref: this.activeRef(), text: "" };
      this.publish();
    }
  }
  discard() {
    if (this.disposed) return;
    this.credentialDraft = { ref: this.activeRef(), text: "" };
    this.credential = { ...this.credential, clearFailed: false };
    this.form.actions().discard();
  }
  async clearCredential() {
    if (this.disposed || !this.credential.writable || this.credential.clearing || this.form.shell().saving) {
      return;
    }
    const ref = this.credential.ref;
    this.credential = { ...this.credential, clearing: true, clearFailed: false };
    this.dropKeyDraft(ref);
    this.publish();
    try {
      const result = await this.ctx.remote.credentials.unset(ref);
      if (this.disposed || this.activeRef() !== ref) return;
      if (result && typeof result === "object" && "ok" in result && !result.ok) {
        this.credential = { ...this.credential, clearing: false, clearFailed: true };
        this.publish();
        return;
      }
      this.credential = { ...this.credential, clearing: false, clearFailed: false };
      await this.readCredential(ref);
    } catch {
      if (this.disposed || this.activeRef() !== ref) return;
      this.credential = { ...this.credential, clearing: false, clearFailed: true };
      this.publish();
    }
  }
  refreshCredential(ref) {
    if (this.disposed || ref !== this.activeRef()) return;
    void this.readCredential(ref);
  }
  inject() {
    return {
      hooks: { pptxCraftSettings: this.store },
      selectChannel: (channel) => {
        this.selectChannel(channel);
      },
      edit: (field, text) => {
        this.edit(field, text);
      },
      resetField: (field) => {
        this.resetField(field);
      },
      clearCredential: () => this.clearCredential(),
      save: () => {
        void this.save();
      },
      discard: () => {
        this.discard();
      }
    };
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const off of this.unsubscribe) {
      off();
    }
    this.unsubscribe.length = 0;
    this.form.dispose();
  }
  activeChannel() {
    const raw = this.form.field("channel").text.trim();
    return isChannelMode(raw) ? raw : "ark-standard";
  }
  activeRef() {
    return CHANNEL_CREDENTIAL_REFS[this.activeChannel()];
  }
  onFormOrScopeChange() {
    if (this.disposed || this.droppingDraft) return;
    const nextRef = this.activeRef();
    if (nextRef !== this.credential.ref) {
      this.dropKeyDraft(nextRef);
      this.credential = {
        ref: nextRef,
        configured: false,
        writable: true,
        loading: true,
        clearing: false,
        clearFailed: false
      };
      this.readSequence += 1;
      this.publish();
      void this.readCredential(nextRef);
      return;
    }
    this.publish();
  }
  dropKeyDraft(nextRef) {
    this.credentialDraft = { ref: nextRef, text: "" };
    if (this.form.field(SECRET_FIELD).text === "") return;
    this.droppingDraft = true;
    try {
      this.form.actions().edit(SECRET_FIELD, "");
    } finally {
      this.droppingDraft = false;
    }
  }
  async readCredential(targetRef) {
    if (this.disposed) return void 0;
    const sequence = ++this.readSequence;
    try {
      const response = await this.ctx.remote.credentials.describe([targetRef]);
      if (this.disposed) return void 0;
      if (!response || !response.ok) {
        if (sequence === this.readSequence && targetRef === this.activeRef()) {
          this.credential = {
            ...this.credential,
            loading: false,
            describeError: response?.error?.message ?? "Failed to describe credential"
          };
          this.publish();
        }
        return void 0;
      }
      const views = response.value;
      if (sequence !== this.readSequence || targetRef !== this.activeRef()) {
        return views;
      }
      const view = views[targetRef];
      this.credential = {
        ref: targetRef,
        configured: view?.configured ?? false,
        writable: view?.writable ?? true,
        ...view?.source !== void 0 ? { source: view.source } : {},
        ...view?.masked !== void 0 ? { masked: view.masked } : {},
        loading: false,
        clearing: this.credential.clearing,
        clearFailed: this.credential.clearFailed
      };
      this.publish();
      return views;
    } catch (error) {
      if (!this.disposed && sequence === this.readSequence && targetRef === this.activeRef()) {
        this.credential = {
          ...this.credential,
          loading: false,
          describeError: error instanceof Error ? error.message : String(error)
        };
        this.publish();
      }
      return void 0;
    }
  }
  async writeKey(value) {
    const ref = this.savingRef;
    try {
      const setResult = await this.ctx.remote.credentials.set(ref, value);
      if (setResult && typeof setResult === "object" && "ok" in setResult && !setResult.ok) {
        return false;
      }
      const views = await this.readCredential(ref);
      return views?.[ref]?.configured ?? false;
    } catch {
      return false;
    }
  }
  projection() {
    const shell = this.form.shell();
    const channelField = this.form.field("channel");
    const channel = this.activeChannel();
    const base = this.scope.getSnapshot().base;
    const rawStandardModel = this.form.field("standardModel");
    const standardInvalid = channel === "ark-standard" && rawStandardModel.text.trim() === "" && !(typeof base?.standardModel === "string" && base.standardModel.trim().length > 0);
    const standardModel = {
      ...rawStandardModel,
      invalid: rawStandardModel.invalid || standardInvalid
    };
    const rawAgentPlanModel = this.form.field("agentPlanModel");
    const agentPlanInvalid = channel === "ark-agent-plan" && rawAgentPlanModel.text.trim() === "" && !(typeof base?.agentPlanModel === "string" && base.agentPlanModel.trim().length > 0);
    const agentPlanModel = {
      ...rawAgentPlanModel,
      invalid: rawAgentPlanModel.invalid || agentPlanInvalid
    };
    const rawCustomBaseUrl = this.form.field("customBaseUrl");
    const customBaseUrlInvalid = channel === "custom" && !isValidCustomBaseUrl(rawCustomBaseUrl.text);
    const customBaseUrl = {
      ...rawCustomBaseUrl,
      invalid: rawCustomBaseUrl.invalid || customBaseUrlInvalid
    };
    const rawCustomModel = this.form.field("customModel");
    const customModelInvalid = channel === "custom" && rawCustomModel.text.trim() === "";
    const customModel = {
      ...rawCustomModel,
      invalid: rawCustomModel.invalid || customModelInvalid
    };
    const secretField = this.form.field(SECRET_FIELD);
    const secretText = this.credentialDraft.ref === this.credential.ref ? secretField.text : "";
    const credentialInvalid = !isValidApiKeyDraft(secretText);
    const credential = {
      ...this.credential,
      text: secretText,
      overridden: false,
      invalid: credentialInvalid
    };
    const invalid = shell.invalid || standardModel.invalid || agentPlanModel.invalid || customBaseUrl.invalid || customModel.invalid || credentialInvalid;
    return {
      ...shell,
      invalid,
      channel,
      channelField,
      standardModel,
      agentPlanModel,
      customBaseUrl,
      customModel,
      credential
    };
  }
  publish() {
    if (this.disposed) return;
    this.store.set(this.projection());
  }
};

// src/client/locales.ts
var NS = "pptxCraft";
var en = {
  studioEyebrow: "KEYNOTE STUDIO \xB7 SEEDREAM 5.5",
  studioTitle: "PPTX Craft Visual Engine",
  studioSubtitle: "Configure the 0-to-1 Seedream 5.5 rendering pipeline and encrypted credential vault.",
  statusChecking: "Checking credentials\u2026",
  statusReady: "0\u21921 Engine Ready",
  statusNeedsKey: "API Key Required for 0\u21921",
  statusOfflineAvailable: "Image \u2192 PPTX ready offline",
  stepChannelNum: "01",
  stepChannelTitle: "Generation Channel",
  stepChannelDesc: "Choose how PPTX Craft connects to Seedream 5.5 for 0-to-1 slide synthesis.",
  stepConfigNum: "02",
  stepConfigTitle: "Model Routing & Credential Vault",
  stepConfigDesc: "Fine-tune the target model ID and bind a write-only API key in DSH secure storage.",
  channelLabel: "Volcengine Ark Channel",
  channelHint: "Select the Seedream 5.5 API channel used for 0-to-1 slide image generation.",
  channelArkStandard: "Volcengine Ark Standard API (Pay-as-you-go / Endpoint)",
  channelArkStandardBadge: "Pay-as-you-go",
  channelArkStandardDesc: "Direct Ark v3 endpoint supporting default models or custom ep-... inference IDs.",
  channelArkAgentPlan: "Volcengine Ark Agent Plan",
  channelArkAgentPlanBadge: "Plan Quota",
  channelArkAgentPlanDesc: "Dedicated Ark Agent Plan endpoint using your included subscription quota.",
  channelCustom: "Custom Endpoint",
  channelCustomBadge: "Enterprise Proxy",
  channelCustomDesc: "Connect an internal gateway or Seedream-compatible OpenAI-style image proxy.",
  endpointLabel: "Active Endpoint",
  endpointCustomUnset: "Enter a custom Base URL below",
  vaultTitle: "Encrypted Credential Vault",
  vaultScopeHint: "Write-only storage \xB7 isolated per channel",
  standardModelLabel: "Model / Endpoint ID",
  standardModelHint: "Default: doubao-seedream-5-5-261028. You may also enter an Ark endpoint ID (ep-...).",
  agentPlanModelLabel: "Agent Plan Model",
  agentPlanModelHint: "Default: doubao-seedream-5.5.",
  customBaseUrlLabel: "Base URL",
  customBaseUrlHint: "Enter an http:// or https:// base URL (e.g. https://ark.example.com/api/v3). /images/generations is appended automatically.",
  customModelLabel: "Model ID",
  customModelHint: "Required when using a custom Seedream-compatible endpoint.",
  apiKeyLabel: "API Key ({ref})",
  apiKeyHint: "Stored securely in DeepSeek Harness credentials under {ref}. Never saved in config files; leave blank to keep the existing key.",
  apiKeyConfigured: "Configured",
  apiKeyConfiguredSource: "Configured ({source})",
  apiKeyUnset: "Not configured",
  apiKeyClear: "Clear saved key",
  apiKeyClearing: "Clearing\u2026",
  apiKeyClearFailed: "Failed to clear the saved API key. Please try again.",
  apiKeyMasked: "Current key: {masked}",
  apiKeyInvalid: "API key must use printable non-whitespace ASCII characters without line breaks.",
  pipelineTitle: "Workflow Readiness",
  pipelineZeroToOneTitle: "Path A \xB7 0\u21921 Slide Synthesis",
  pipelineZeroToOneDesc: "15 visual styles via slide-imagegen + optional Huawei red/white style.",
  pipelineOfflineTitle: "Path B \xB7 Image / SVG \u2192 Editable PPTX",
  pipelineOfflineBadge: "Always Ready Offline",
  invalidChannel: "Choose a valid channel preset.",
  invalidModel: "Model ID must not be empty.",
  invalidCustomBaseUrl: "Enter a valid http:// or https:// URL without embedded credentials.",
  invalidCustomModel: "Enter a non-empty model ID for the custom endpoint.",
  offlineNotice: "An API key is only needed for 0-to-1 image generation; converting uploaded images or SVGs to PPTX requires no configuration.",
  overridden: "Overridden",
  reset: "Reset to default",
  unavailable: "PPTX Craft settings are unavailable because the host plugin is not loaded.",
  readOnly: "This deployment stores settings read-only.",
  saveFailed: "Could not save settings or credentials. Review your inputs and try again.",
  save: "Save",
  saving: "Saving\u2026"
};
var zh = {
  studioEyebrow: "KEYNOTE STUDIO \xB7 SEEDREAM 5.5",
  studioTitle: "PPTX Craft \u5E7B\u706F\u7247\u89C6\u89C9\u5F15\u64CE",
  studioSubtitle: "\u914D\u7F6E 0\u21921 Seedream 5.5 \u9AD8\u9636\u6784\u56FE\u901A\u9053\u4E0E\u52A0\u5BC6\u51ED\u636E\u4FDD\u9669\u7BB1\uFF0C\u9A71\u52A8\u539F\u751F\u53EF\u7F16\u8F91 PPTX \u4EA4\u4ED8\u3002",
  statusChecking: "\u6B63\u5728\u68C0\u6D4B\u51ED\u636E\u2026",
  statusReady: "0\u21921 \u751F\u56FE\u5DF2\u5C31\u7EEA",
  statusNeedsKey: "0\u21921 \u5F85\u914D\u7F6E API Key",
  statusOfflineAvailable: "\u56FE\u7247\u8F6C PPTX \u79BB\u7EBF\u53EF\u7528",
  stepChannelNum: "01",
  stepChannelTitle: "\u751F\u56FE\u5F15\u64CE\u901A\u9053",
  stepChannelDesc: "\u9009\u62E9 0\u21921 \u751F\u6210\u9AD8\u7CBE\u5E7B\u706F\u7247\u6548\u679C\u56FE\u65F6\u8C03\u7528\u7684 Seedream 5.5 \u670D\u52A1\u901A\u9053\u3002",
  stepConfigNum: "02",
  stepConfigTitle: "\u6A21\u578B\u8DEF\u7531\u4E0E\u51ED\u636E\u4FDD\u9669\u7BB1",
  stepConfigDesc: "\u914D\u7F6E\u76EE\u6807\u6A21\u578B\u6216\u63A8\u7406\u63A5\u5165\u70B9\uFF0C\u5E76\u5728 DSH \u52A0\u5BC6\u51ED\u636E\u5E93\u4E2D\u7ED1\u5B9A\u53EA\u5199\u5BC6\u94A5\u3002",
  channelLabel: "\u706B\u5C71\u65B9\u821F\u901A\u9053",
  channelHint: "\u9009\u62E9\u7528\u4E8E 0-1 \u751F\u6210\u5E7B\u706F\u7247\u56FE\u50CF\u65F6\u7684 Seedream 5.5 \u63A5\u53E3\u901A\u9053\u3002",
  channelArkStandard: "\u6807\u51C6\u706B\u5C71\u65B9\u821F API\uFF08\u6309\u91CF / \u63A5\u5165\u70B9\uFF09",
  channelArkStandardBadge: "\u6309\u91CF\u8BA1\u8D39 \xB7 \u63A8\u8350",
  channelArkStandardDesc: "\u76F4\u8FDE\u65B9\u821F v3 \u6807\u51C6\u63A5\u53E3\uFF0C\u652F\u6301\u9ED8\u8BA4\u6A21\u578B\u540D\u6216\u81EA\u5B9A\u4E49\u63A8\u7406\u63A5\u5165\u70B9\uFF08ep-...\uFF09\u3002",
  channelArkAgentPlan: "\u706B\u5C71\u65B9\u821F Agent Plan \u5957\u9910",
  channelArkAgentPlanBadge: "\u5957\u9910\u989D\u5EA6",
  channelArkAgentPlanDesc: "\u63A5\u5165\u65B9\u821F Agent Plan \u4E13\u5C5E\u901A\u9053\uFF0C\u76F4\u63A5\u590D\u7528\u8BA2\u9605\u5957\u9910\u5185\u751F\u56FE\u989D\u5EA6\u3002",
  channelCustom: "\u81EA\u5B9A\u4E49\u7AEF\u70B9",
  channelCustomBadge: "\u4F01\u4E1A\u4EE3\u7406",
  channelCustomDesc: "\u5BF9\u63A5\u4F01\u4E1A\u5185\u7F51\u7F51\u5173\u6216\u4EFB\u610F Seedream \u517C\u5BB9\u7684\u56FE\u50CF\u751F\u6210\u4EE3\u7406\u670D\u52A1\u3002",
  endpointLabel: "\u5F53\u524D\u751F\u6548\u7AEF\u70B9",
  endpointCustomUnset: "\u8BF7\u5728\u4E0B\u65B9\u586B\u5199\u81EA\u5B9A\u4E49 Base URL",
  vaultTitle: "\u52A0\u5BC6\u51ED\u636E\u4FDD\u9669\u7BB1",
  vaultScopeHint: "\u53EA\u5199\u9694\u79BB\u5B58\u50A8 \xB7 \u6309\u901A\u9053\u72EC\u7ACB\u7ED1\u5B9A",
  standardModelLabel: "\u6A21\u578B / \u63A5\u5165\u70B9 ID",
  standardModelHint: "\u9ED8\u8BA4\uFF1Adoubao-seedream-5-5-261028\uFF0C\u4E5F\u53EF\u586B\u5199\u81EA\u5B9A\u4E49\u63A8\u7406\u63A5\u5165\u70B9 ID\uFF08ep-...\uFF09\u3002",
  agentPlanModelLabel: "Agent Plan \u6A21\u578B\u540D\u79F0",
  agentPlanModelHint: "\u9ED8\u8BA4\uFF1Adoubao-seedream-5.5\u3002",
  customBaseUrlLabel: "\u63A5\u53E3 Base URL",
  customBaseUrlHint: "\u586B\u5199 http:// \u6216 https:// \u5F00\u5934\u7684\u5730\u5740\uFF08\u5982 https://ark.example.com/api/v3\uFF09\uFF0C\u63D2\u4EF6\u4F1A\u81EA\u52A8\u8865\u5168 /images/generations\u3002",
  customModelLabel: "\u6A21\u578B ID",
  customModelHint: "\u4F7F\u7528\u81EA\u5B9A\u4E49 Seedream \u517C\u5BB9\u7AEF\u70B9\u65F6\u5FC5\u586B\u3002",
  apiKeyLabel: "API Key\uFF08{ref}\uFF09",
  apiKeyHint: "\u5BC6\u94A5\u4EC5\u4FDD\u5B58\u5728 DeepSeek Harness \u51ED\u636E\u5E93\uFF08{ref}\uFF09\u4E2D\uFF0C\u7EDD\u4E0D\u5199\u5165\u914D\u7F6E\u6587\u4EF6\uFF1B\u7559\u7A7A\u4FDD\u5B58\u5C06\u4FDD\u7559\u73B0\u6709\u5BC6\u94A5\u3002",
  apiKeyConfigured: "\u5DF2\u914D\u7F6E",
  apiKeyConfiguredSource: "\u5DF2\u914D\u7F6E\uFF08{source}\uFF09",
  apiKeyUnset: "\u672A\u914D\u7F6E",
  apiKeyClear: "\u6E05\u9664\u5DF2\u5B58\u5BC6\u94A5",
  apiKeyClearing: "\u6E05\u9664\u4E2D\u2026",
  apiKeyClearFailed: "\u6E05\u9664\u5DF2\u5B58\u5BC6\u94A5\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\u3002",
  apiKeyMasked: "\u5F53\u524D\u5BC6\u94A5\uFF1A{masked}",
  apiKeyInvalid: "API Key \u4E0D\u80FD\u5305\u542B\u6362\u884C\u7B26\u3001\u7A7A\u683C\u6216\u975E ASCII \u63A7\u5236\u5B57\u7B26\u3002",
  pipelineTitle: "\u53CC\u8DEF\u5F84\u80FD\u529B\u72B6\u6001",
  pipelineZeroToOneTitle: "\u8DEF\u5F84 A \xB7 0\u21921 \u9AD8\u9636\u5E7B\u706F\u7247\u751F\u6210",
  pipelineZeroToOneDesc: "\u9ED8\u8BA4\u652F\u6301 15 \u79CD\u5546\u4E1A/\u79D1\u6280/\u5B66\u672F\u89C6\u89C9\u98CE\u683C\uFF0C\u663E\u5F0F\u6307\u5B9A\u53EF\u5207\u6362\u534E\u4E3A\u98CE\u3002",
  pipelineOfflineTitle: "\u8DEF\u5F84 B \xB7 \u56FE\u7247 / SVG \u2192 \u539F\u751F\u53EF\u7F16\u8F91 PPTX",
  pipelineOfflineBadge: "\u79BB\u7EBF\u514D\u914D\u7F6E\u5373\u7528",
  invalidChannel: "\u8BF7\u9009\u62E9\u6709\u6548\u7684\u706B\u5C71\u65B9\u821F\u901A\u9053\u3002",
  invalidModel: "\u6A21\u578B ID \u4E0D\u80FD\u4E3A\u7A7A\u3002",
  invalidCustomBaseUrl: "\u8BF7\u8F93\u5165\u6709\u6548\u7684 http:// \u6216 https:// URL\uFF0C\u4E14\u4E0D\u80FD\u5728 URL \u4E2D\u5D4C\u5165\u7528\u6237\u540D\u6216\u5BC6\u7801\u3002",
  invalidCustomModel: "\u81EA\u5B9A\u4E49\u7AEF\u70B9\u6A21\u5F0F\u4E0B\u5FC5\u987B\u586B\u5199\u6A21\u578B ID\u3002",
  offlineNotice: "\u4EC5\u5728\u4F7F\u7528 0-1 \u751F\u56FE\u529F\u80FD\u65F6\u9700\u8981\u914D\u7F6E Key\uFF1B\u4E0A\u4F20\u56FE\u7247\u8F6C SVG / PPTX \u65E0\u9700\u914D\u7F6E",
  overridden: "\u5DF2\u8986\u76D6",
  reset: "\u6062\u590D\u9ED8\u8BA4",
  unavailable: "PPTX Craft \u5BBF\u4E3B\u63D2\u4EF6\u5F53\u524D\u672A\u52A0\u8F7D\uFF0C\u6682\u65F6\u65E0\u6CD5\u4FEE\u6539\u914D\u7F6E\u3002",
  readOnly: "\u672C\u90E8\u7F72\u7684\u8BBE\u7F6E\u4E3A\u53EA\u8BFB\u3002",
  saveFailed: "\u4FDD\u5B58\u914D\u7F6E\u6216\u51ED\u636E\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u8F93\u5165\u540E\u91CD\u8BD5\u3002",
  save: "\u4FDD\u5B58",
  saving: "\u4FDD\u5B58\u4E2D\u2026"
};
function formLabels(t) {
  return {
    unavailable: t("unavailable"),
    readOnly: t("readOnly"),
    saveFailed: t("saveFailed"),
    save: t("save"),
    saving: t("saving")
  };
}

// src/client/SettingsView.tsx
var import_client2 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/SettingsView.module.css
var __css = ".pptx_craft_e63b49_studio{display:flex;flex-direction:column;gap:20px}.pptx_craft_e63b49_hero{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:20px;padding:20px 22px;border-radius:14px;border:.5px solid color-mix(in srgb,var(--dsw-alias-state-business-primary) 26%,var(--dsw-alias-border-l3));background:radial-gradient(120% 140% at 100% 0%,color-mix(in srgb,var(--dsw-alias-state-business-primary) 14%,transparent) 0%,transparent 58%),radial-gradient(90% 110% at 0% 100%,color-mix(in srgb,var(--dsw-static-amber-500) 7%,transparent) 0%,transparent 55%),var(--dsw-alias-bg-module-platform);box-shadow:inset 0 1px color-mix(in srgb,var(--dsw-static-neutral-00) 8%,transparent),0 8px 24px -16px #0f172a59}.pptx_craft_e63b49_heroGridBg{position:absolute;inset:0;pointer-events:none;opacity:.28;background-image:linear-gradient(to right,var(--dsw-alias-border-l1) 1px,transparent 1px),linear-gradient(to bottom,var(--dsw-alias-border-l1) 1px,transparent 1px);background-size:28px 28px;mask-image:linear-gradient(110deg,transparent 22%,rgba(0,0,0,.85) 100%);-webkit-mask-image:linear-gradient(110deg,transparent 22%,rgba(0,0,0,.85) 100%)}.pptx_craft_e63b49_heroMain{position:relative;z-index:1;display:flex;align-items:center;gap:16px;min-width:0}.pptx_craft_e63b49_emblem{flex:none;width:48px;height:48px;border-radius:12px;display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-state-business-primary);background:linear-gradient(145deg,color-mix(in srgb,var(--dsw-alias-state-business-primary) 16%,var(--dsw-alias-bg-layer-1)),color-mix(in srgb,var(--dsw-static-violet-400) 8%,var(--dsw-alias-bg-layer-2)));border:.5px solid color-mix(in srgb,var(--dsw-alias-state-business-primary) 32%,var(--dsw-alias-border-l3));box-shadow:inset 0 1px color-mix(in srgb,var(--dsw-static-neutral-00) 14%,transparent),0 6px 14px -8px color-mix(in srgb,var(--dsw-alias-state-business-primary) 45%,transparent)}.pptx_craft_e63b49_emblemSvg{width:28px;height:28px}.pptx_craft_e63b49_heroCopy{display:flex;flex-direction:column;gap:3px;min-width:0}.pptx_craft_e63b49_eyebrow{font-size:10px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--dsw-alias-state-business-primary)}.pptx_craft_e63b49_heroTitle{margin:0;font-size:16px;font-weight:600;letter-spacing:-.015em;line-height:1.3;color:var(--dsw-alias-label-primary)}.pptx_craft_e63b49_heroSubtitle{margin:0;font-size:12.5px;line-height:1.5;color:var(--dsw-alias-label-secondary)}.pptx_craft_e63b49_heroStatusWrap{position:relative;z-index:1;flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:6px}.pptx_craft_e63b49_statusPill{display:inline-flex;align-items:center;gap:7px;padding:5px 11px;border-radius:999px;font-size:12px;font-weight:600;line-height:1.3;border:.5px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary)}.pptx_craft_e63b49_statusPill[data-tone=ready]{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-state-success-primary)}.pptx_craft_e63b49_statusPill[data-tone=pending]{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-state-warn-primary)}.pptx_craft_e63b49_statusDot{width:7px;height:7px;border-radius:50%;background:currentColor;box-shadow:0 0 0 3px color-mix(in srgb,currentColor 20%,transparent)}.pptx_craft_e63b49_statusMeta{display:flex;align-items:center;gap:6px}.pptx_craft_e63b49_refChip{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;padding:2px 7px;border-radius:5px;background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}.pptx_craft_e63b49_statusSub{font-size:11px;color:var(--dsw-alias-label-tertiary)}.pptx_craft_e63b49_section{display:flex;flex-direction:column;gap:12px}.pptx_craft_e63b49_sectionHead{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.pptx_craft_e63b49_sectionTitleGroup{display:flex;align-items:flex-start;gap:10px;min-width:0}.pptx_craft_e63b49_stepNum{flex:none;margin-top:1px;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;font-weight:700;line-height:1;padding:5px 7px;border-radius:6px;letter-spacing:.04em;color:var(--dsw-alias-state-business-primary);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 12%,transparent);border:.5px solid color-mix(in srgb,var(--dsw-alias-state-business-primary) 26%,transparent)}.pptx_craft_e63b49_sectionTitle{margin:0;font-size:14px;font-weight:600;line-height:1.35;color:var(--dsw-alias-label-primary)}.pptx_craft_e63b49_sectionDesc{margin:2px 0 0;font-size:12px;line-height:1.45;color:var(--dsw-alias-label-tertiary)}.pptx_craft_e63b49_badges{display:inline-flex;align-items:center;gap:8px;flex:none}.pptx_craft_e63b49_reset{border:none;background:none;padding:0;font:inherit;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary);cursor:pointer}@media(hover:hover){.pptx_craft_e63b49_reset:hover:not(:disabled){color:var(--dsw-alias-label-primary)}}.pptx_craft_e63b49_reset:disabled{cursor:default;opacity:.5}.pptx_craft_e63b49_channelGrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.pptx_craft_e63b49_channelCard{position:relative;appearance:none;text-align:left;font:inherit;display:flex;flex-direction:column;gap:8px;padding:15px 15px 14px;border-radius:12px;border:.5px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);cursor:pointer;transition:transform .14s ease,border-color .14s ease,background-color .14s ease,box-shadow .14s ease}.pptx_craft_e63b49_channelCard[data-selected=true]{border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 72%,transparent);background:linear-gradient(165deg,color-mix(in srgb,var(--dsw-alias-state-business-primary) 11%,var(--dsw-alias-bg-module-platform)),var(--dsw-alias-bg-module-platform) 68%);box-shadow:inset 0 1px color-mix(in srgb,var(--dsw-alias-state-business-primary) 26%,transparent),0 0 0 1px color-mix(in srgb,var(--dsw-alias-state-business-primary) 24%,transparent),0 8px 20px -14px color-mix(in srgb,var(--dsw-alias-state-business-primary) 55%,transparent)}@media(hover:hover){.pptx_craft_e63b49_channelCard:hover:not(:disabled){transform:translateY(-1px);border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 48%,var(--dsw-alias-border-l4))}}.pptx_craft_e63b49_channelCard:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}.pptx_craft_e63b49_channelCard:disabled{cursor:default;opacity:.62}.pptx_craft_e63b49_channelCardTop{display:flex;align-items:center;gap:8px}.pptx_craft_e63b49_channelIcon{width:30px;height:30px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;flex:none;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l2)}.pptx_craft_e63b49_channelIcon[data-selected=true]{color:var(--dsw-alias-state-business-primary);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 14%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 35%,transparent)}.pptx_craft_e63b49_channelIconSvg{width:16px;height:16px}.pptx_craft_e63b49_channelBadge{font-size:10.5px;font-weight:600;padding:2px 7px;border-radius:999px;background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-tertiary)}.pptx_craft_e63b49_channelBadge[data-selected=true]{color:var(--dsw-alias-state-business-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 30%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 10%,var(--dsw-alias-bg-layer-1))}.pptx_craft_e63b49_radioIndicator{margin-left:auto;width:16px;height:16px;border-radius:50%;border:1.5px solid var(--dsw-alias-border-l4);display:inline-flex;align-items:center;justify-content:center;flex:none}.pptx_craft_e63b49_radioIndicator[data-selected=true]{border-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-state-business-primary)}.pptx_craft_e63b49_radioDot{width:6px;height:6px;border-radius:50%;background:var(--dsw-static-neutral-00)}.pptx_craft_e63b49_channelName{font-size:13.5px;font-weight:600;line-height:1.35;color:var(--dsw-alias-label-primary)}.pptx_craft_e63b49_channelDesc{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary);flex:1}.pptx_craft_e63b49_channelSpecs{display:flex;flex-wrap:wrap;gap:6px;padding-top:4px}.pptx_craft_e63b49_specChip{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:10.5px;padding:2px 6px;border-radius:5px;background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-tertiary)}.pptx_craft_e63b49_configCard{display:flex;flex-direction:column;border-radius:14px;border:.5px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-module-platform);overflow:hidden;box-shadow:inset 0 1px color-mix(in srgb,var(--dsw-static-neutral-00) 5%,transparent)}.pptx_craft_e63b49_endpointStrip{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 18px;border-bottom:.5px solid var(--dsw-alias-border-l2);background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 60%,transparent)}.pptx_craft_e63b49_endpointLabel{flex:none;font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary)}.pptx_craft_e63b49_endpointValue{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pptx_craft_e63b49_fieldsZone{padding:4px 18px 8px}.pptx_craft_e63b49_vaultZone{display:flex;flex-direction:column;gap:4px;padding:14px 18px 16px;border-top:.5px solid var(--dsw-alias-border-l2);background:linear-gradient(180deg,color-mix(in srgb,var(--dsw-alias-state-business-primary) 4%,transparent) 0%,transparent 100%)}.pptx_craft_e63b49_vaultBanner{display:flex;align-items:center;gap:10px;padding-bottom:4px}.pptx_craft_e63b49_vaultIcon{width:28px;height:28px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;flex:none;color:var(--dsw-alias-state-business-primary);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 12%,var(--dsw-alias-bg-layer-1));border:.5px solid color-mix(in srgb,var(--dsw-alias-state-business-primary) 26%,transparent)}.pptx_craft_e63b49_vaultIconSvg{width:15px;height:15px}.pptx_craft_e63b49_vaultHeaderCopy{display:flex;flex-direction:column;min-width:0;flex:1}.pptx_craft_e63b49_vaultTitle{font-size:12.5px;font-weight:600;line-height:1.3;color:var(--dsw-alias-label-primary)}.pptx_craft_e63b49_vaultSubtitle{font-size:11.5px;line-height:1.4;color:var(--dsw-alias-label-tertiary)}.pptx_craft_e63b49_vaultRefBadge{flex:none;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;font-weight:600;padding:3px 8px;border-radius:6px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l2)}.pptx_craft_e63b49_secretGroup{display:flex;flex-direction:column;gap:8px}.pptx_craft_e63b49_vaultFooterRow{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-top:2px}.pptx_craft_e63b49_maskedPill{display:inline-flex;align-items:center;gap:7px;padding:4px 10px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,var(--dsw-alias-bg-layer-1));border:.5px solid color-mix(in srgb,var(--dsw-alias-state-success-primary) 30%,transparent)}.pptx_craft_e63b49_maskedDot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-success-primary)}.pptx_craft_e63b49_maskedText{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11.5px;color:var(--dsw-alias-label-primary)}.pptx_craft_e63b49_secretActions{display:flex;align-items:center;gap:8px}.pptx_craft_e63b49_error{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-state-error-primary)}.pptx_craft_e63b49_pipelineStrip{display:flex;flex-direction:column}.pptx_craft_e63b49_pipelineGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.pptx_craft_e63b49_pipelineCard{display:flex;flex-direction:column;gap:6px;padding:13px 16px;border-radius:12px;border:.5px solid var(--dsw-alias-border-l2);background:color-mix(in srgb,var(--dsw-alias-bg-module-platform) 72%,transparent)}.pptx_craft_e63b49_pipelineHead{display:flex;align-items:center;justify-content:space-between;gap:8px}.pptx_craft_e63b49_pipelineTitle{font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-primary)}.pptx_craft_e63b49_pipelineTag{flex:none;font-size:10.5px;font-weight:600;padding:2px 8px;border-radius:999px;background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}.pptx_craft_e63b49_pipelineTag[data-tone=ready]{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 34%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,var(--dsw-alias-bg-layer-1))}.pptx_craft_e63b49_pipelineTag[data-tone=pending]{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 34%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,var(--dsw-alias-bg-layer-1))}.pptx_craft_e63b49_pipelineDesc,.pptx_craft_e63b49_offlineNotice{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary)}@media(max-width:720px){.pptx_craft_e63b49_hero{flex-direction:column;align-items:flex-start}.pptx_craft_e63b49_heroStatusWrap{align-items:flex-start}.pptx_craft_e63b49_channelGrid,.pptx_craft_e63b49_pipelineGrid{grid-template-columns:1fr}.pptx_craft_e63b49_endpointStrip{flex-direction:column;align-items:flex-start;gap:4px}.pptx_craft_e63b49_endpointValue{max-width:100%}}";
var __tagId = "pptx_craft/src/client/SettingsView.module.css";
var __pkgId = "pptx_craft";
var __relPath = "src/client/SettingsView.module.css";
if (typeof document !== "undefined" && document.head) {
  const __managed = document.querySelector("style[data-plugin=" + JSON.stringify(__pkgId) + "][data-path=" + JSON.stringify(__relPath) + "]");
  if (!__managed) {
    let __tag = document.querySelector("style[data-plugin-css=" + JSON.stringify(__tagId) + "]");
    if (!__tag) {
      __tag = document.createElement("style");
      __tag.dataset.plugin = __pkgId;
      __tag.dataset.pluginCss = __tagId;
      document.head.appendChild(__tag);
    }
    if (__tag.textContent !== __css) __tag.textContent = __css;
  }
}
var SettingsView_default = { "studio": "pptx_craft_e63b49_studio", "hero": "pptx_craft_e63b49_hero", "heroGridBg": "pptx_craft_e63b49_heroGridBg", "heroMain": "pptx_craft_e63b49_heroMain", "emblem": "pptx_craft_e63b49_emblem", "emblemSvg": "pptx_craft_e63b49_emblemSvg", "heroCopy": "pptx_craft_e63b49_heroCopy", "eyebrow": "pptx_craft_e63b49_eyebrow", "heroTitle": "pptx_craft_e63b49_heroTitle", "heroSubtitle": "pptx_craft_e63b49_heroSubtitle", "heroStatusWrap": "pptx_craft_e63b49_heroStatusWrap", "statusPill": "pptx_craft_e63b49_statusPill", "statusDot": "pptx_craft_e63b49_statusDot", "statusMeta": "pptx_craft_e63b49_statusMeta", "refChip": "pptx_craft_e63b49_refChip", "statusSub": "pptx_craft_e63b49_statusSub", "section": "pptx_craft_e63b49_section", "sectionHead": "pptx_craft_e63b49_sectionHead", "sectionTitleGroup": "pptx_craft_e63b49_sectionTitleGroup", "stepNum": "pptx_craft_e63b49_stepNum", "sectionTitle": "pptx_craft_e63b49_sectionTitle", "sectionDesc": "pptx_craft_e63b49_sectionDesc", "badges": "pptx_craft_e63b49_badges", "reset": "pptx_craft_e63b49_reset", "channelGrid": "pptx_craft_e63b49_channelGrid", "channelCard": "pptx_craft_e63b49_channelCard", "channelCardTop": "pptx_craft_e63b49_channelCardTop", "channelIcon": "pptx_craft_e63b49_channelIcon", "channelIconSvg": "pptx_craft_e63b49_channelIconSvg", "channelBadge": "pptx_craft_e63b49_channelBadge", "radioIndicator": "pptx_craft_e63b49_radioIndicator", "radioDot": "pptx_craft_e63b49_radioDot", "channelName": "pptx_craft_e63b49_channelName", "channelDesc": "pptx_craft_e63b49_channelDesc", "channelSpecs": "pptx_craft_e63b49_channelSpecs", "specChip": "pptx_craft_e63b49_specChip", "configCard": "pptx_craft_e63b49_configCard", "endpointStrip": "pptx_craft_e63b49_endpointStrip", "endpointLabel": "pptx_craft_e63b49_endpointLabel", "endpointValue": "pptx_craft_e63b49_endpointValue", "fieldsZone": "pptx_craft_e63b49_fieldsZone", "vaultZone": "pptx_craft_e63b49_vaultZone", "vaultBanner": "pptx_craft_e63b49_vaultBanner", "vaultIcon": "pptx_craft_e63b49_vaultIcon", "vaultIconSvg": "pptx_craft_e63b49_vaultIconSvg", "vaultHeaderCopy": "pptx_craft_e63b49_vaultHeaderCopy", "vaultTitle": "pptx_craft_e63b49_vaultTitle", "vaultSubtitle": "pptx_craft_e63b49_vaultSubtitle", "vaultRefBadge": "pptx_craft_e63b49_vaultRefBadge", "secretGroup": "pptx_craft_e63b49_secretGroup", "vaultFooterRow": "pptx_craft_e63b49_vaultFooterRow", "maskedPill": "pptx_craft_e63b49_maskedPill", "maskedDot": "pptx_craft_e63b49_maskedDot", "maskedText": "pptx_craft_e63b49_maskedText", "secretActions": "pptx_craft_e63b49_secretActions", "error": "pptx_craft_e63b49_error", "pipelineStrip": "pptx_craft_e63b49_pipelineStrip", "pipelineGrid": "pptx_craft_e63b49_pipelineGrid", "pipelineCard": "pptx_craft_e63b49_pipelineCard", "pipelineHead": "pptx_craft_e63b49_pipelineHead", "pipelineTitle": "pptx_craft_e63b49_pipelineTitle", "pipelineTag": "pptx_craft_e63b49_pipelineTag", "pipelineDesc": "pptx_craft_e63b49_pipelineDesc", "offlineNotice": "pptx_craft_e63b49_offlineNotice" };

// src/client/SettingsView.tsx
var import_jsx_runtime = require("react/jsx-runtime");
var CHANNEL_OPTIONS = [
  {
    mode: "ark-standard",
    titleKey: "channelArkStandard",
    badgeKey: "channelArkStandardBadge",
    descKey: "channelArkStandardDesc",
    modelSpec: CHANNEL_DEFAULTS["ark-standard"].model,
    credRef: CHANNEL_CREDENTIAL_REFS["ark-standard"]
  },
  {
    mode: "ark-agent-plan",
    titleKey: "channelArkAgentPlan",
    badgeKey: "channelArkAgentPlanBadge",
    descKey: "channelArkAgentPlanDesc",
    modelSpec: CHANNEL_DEFAULTS["ark-agent-plan"].model,
    credRef: CHANNEL_CREDENTIAL_REFS["ark-agent-plan"]
  },
  {
    mode: "custom",
    titleKey: "channelCustom",
    badgeKey: "channelCustomBadge",
    descKey: "channelCustomDesc",
    modelSpec: "Custom OpenAI / Ark",
    credRef: CHANNEL_CREDENTIAL_REFS.custom
  }
];
function StudioEmblem() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { className: SettingsView_default.emblemSvg, viewBox: "0 0 40 40", fill: "none", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "4", y: "8", width: "32", height: "22", rx: "4", stroke: "currentColor", strokeWidth: "1.5", opacity: "0.9" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "8.5", y: "12.5", width: "11", height: "2.4", rx: "1.2", fill: "currentColor", opacity: "0.92" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "8.5", y: "17.5", width: "9.5", height: "8", rx: "1.8", stroke: "currentColor", strokeWidth: "1.2", opacity: "0.65" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "20.5", y: "17.5", width: "11", height: "8", rx: "1.8", stroke: "currentColor", strokeWidth: "1.2", opacity: "0.65" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M31.5 28.5L32.7 31.8L36 33L32.7 34.2L31.5 37.5L30.3 34.2L27 33L30.3 31.8L31.5 28.5Z", fill: "currentColor" })
  ] });
}
function ChannelIcon({ mode }) {
  if (mode === "ark-standard") {
    return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { className: SettingsView_default.channelIconSvg, viewBox: "0 0 20 20", fill: "none", "aria-hidden": "true", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
        "path",
        {
          d: "M5.5 14.5H14.2C16.02 14.5 17.5 13.06 17.5 11.28C17.5 9.64 16.25 8.29 14.62 8.1C14.12 5.76 12.04 4 9.55 4C6.76 4 4.5 6.23 4.5 8.98C4.5 9.18 4.51 9.37 4.54 9.56C3.36 10.02 2.5 11.16 2.5 12.5C2.5 13.6 3.39 14.5 4.5 14.5H5.5Z",
          stroke: "currentColor",
          strokeWidth: "1.4",
          strokeLinecap: "round",
          strokeLinejoin: "round"
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
        "path",
        {
          d: "M10.4 8.2L8.7 11.2H11.1L9.6 14",
          stroke: "currentColor",
          strokeWidth: "1.4",
          strokeLinecap: "round",
          strokeLinejoin: "round"
        }
      )
    ] });
  }
  if (mode === "ark-agent-plan") {
    return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { className: SettingsView_default.channelIconSvg, viewBox: "0 0 20 20", fill: "none", "aria-hidden": "true", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
        "path",
        {
          d: "M10 2.5L12.1 7.9L17.5 10L12.1 12.1L10 17.5L7.9 12.1L2.5 10L7.9 7.9L10 2.5Z",
          stroke: "currentColor",
          strokeWidth: "1.4",
          strokeLinejoin: "round"
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "10", cy: "10", r: "1.6", fill: "currentColor" })
    ] });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { className: SettingsView_default.channelIconSvg, viewBox: "0 0 20 20", fill: "none", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3.5 6H16.5M3.5 10H16.5M3.5 14H16.5", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "7", cy: "6", r: "1.7", fill: "var(--dsw-alias-bg-layer-1)", stroke: "currentColor", strokeWidth: "1.4" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "13", cy: "10", r: "1.7", fill: "var(--dsw-alias-bg-layer-1)", stroke: "currentColor", strokeWidth: "1.4" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "8.5", cy: "14", r: "1.7", fill: "var(--dsw-alias-bg-layer-1)", stroke: "currentColor", strokeWidth: "1.4" })
  ] });
}
function ShieldLockIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { className: SettingsView_default.vaultIconSvg, viewBox: "0 0 20 20", fill: "none", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
      "path",
      {
        d: "M10 2.6L16 5.1V9.6C16 13.45 13.44 16.73 10 17.7C6.56 16.73 4 13.45 4 9.6V5.1L10 2.6Z",
        stroke: "currentColor",
        strokeWidth: "1.4",
        strokeLinejoin: "round"
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "7.8", y: "9.5", width: "4.4", height: "3.6", rx: "1", stroke: "currentColor", strokeWidth: "1.3" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8.7 9.5V8.3C8.7 7.58 9.28 7 10 7C10.72 7 11.3 7.58 11.3 8.3V9.5", stroke: "currentColor", strokeWidth: "1.3" })
  ] });
}
function resolveEndpointPreview(channel, customBaseUrl, unsetFallback) {
  if (channel === "ark-standard") {
    return CHANNEL_DEFAULTS["ark-standard"].url;
  }
  if (channel === "ark-agent-plan") {
    return CHANNEL_DEFAULTS["ark-agent-plan"].url;
  }
  const trimmed = customBaseUrl.trim().replace(/\/+$/, "");
  return trimmed ? `${trimmed}/images/generations` : unsetFallback;
}
function SettingsView(props) {
  const { t } = props;
  const state = props.usePptxCraftSettings((snapshot) => snapshot);
  if (props.view === "summary") {
    return t("offlineNotice");
  }
  const disabled = !state.writable || state.saving;
  const { credential } = state;
  const secretStateLabel = credential.configured ? credential.source ? t("apiKeyConfiguredSource", { source: credential.source }) : t("apiKeyConfigured") : t("apiKeyUnset");
  const statusTone = credential.loading ? "loading" : credential.configured ? "ready" : "pending";
  const statusHeading = credential.loading ? t("statusChecking") : credential.configured ? t("statusReady") : t("statusNeedsKey");
  const endpointPreview = resolveEndpointPreview(
    state.channel,
    state.customBaseUrl.text,
    t("endpointCustomUnset")
  );
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_client2.SettingsForm, { labels: formLabels(t), state, onSave: props.save, onDiscard: props.discard, children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.studio, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { className: SettingsView_default.hero, "aria-label": t("studioTitle"), children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: SettingsView_default.heroGridBg, "aria-hidden": "true" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.heroMain, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: SettingsView_default.emblem, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StudioEmblem, {}) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.heroCopy, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.eyebrow, children: t("studioEyebrow") }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { className: SettingsView_default.heroTitle, children: t("studioTitle") }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: SettingsView_default.heroSubtitle, children: t("studioSubtitle") })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.heroStatusWrap, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.statusPill, "data-tone": statusTone, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.statusDot, "aria-hidden": "true" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.statusText, children: statusHeading })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.statusMeta, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { className: SettingsView_default.refChip, children: credential.ref }),
          !credential.configured && !credential.loading ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.statusSub, children: t("statusOfflineAvailable") }) : null
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { className: SettingsView_default.section, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.sectionHead, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.sectionTitleGroup, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.stepNum, children: t("stepChannelNum") }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", { className: SettingsView_default.sectionTitle, id: "pptx-craft-channel-heading", children: t("stepChannelTitle") }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: SettingsView_default.sectionDesc, children: t("stepChannelDesc") })
          ] })
        ] }),
        state.channelField.overridden ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: SettingsView_default.badges, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_client2.Tag, { tone: "neutral", children: t("overridden") }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            "button",
            {
              type: "button",
              className: SettingsView_default.reset,
              disabled,
              onClick: () => {
                props.resetField("channel");
              },
              children: t("reset")
            }
          )
        ] }) : null
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
        "div",
        {
          id: "pptx-craft-channel",
          className: SettingsView_default.channelGrid,
          role: "radiogroup",
          "aria-labelledby": "pptx-craft-channel-heading",
          "aria-invalid": state.channelField.invalid || void 0,
          children: CHANNEL_OPTIONS.map((option) => {
            const selected = state.channel === option.mode;
            return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
              "button",
              {
                type: "button",
                role: "radio",
                "aria-checked": selected,
                disabled,
                "data-selected": selected || void 0,
                className: SettingsView_default.channelCard,
                onClick: () => {
                  props.selectChannel(option.mode);
                },
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.channelCardTop, children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.channelIcon, "data-selected": selected || void 0, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChannelIcon, { mode: option.mode }) }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.channelBadge, "data-selected": selected || void 0, children: t(option.badgeKey) }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.radioIndicator, "data-selected": selected || void 0, "aria-hidden": "true", children: selected ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.radioDot }) : null })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: SettingsView_default.channelName, children: t(option.titleKey) }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: SettingsView_default.channelDesc, children: t(option.descKey) }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: SettingsView_default.channelSpecs, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { className: SettingsView_default.specChip, children: option.credRef }) })
                ]
              },
              option.mode
            );
          })
        }
      ),
      state.channelField.invalid ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: SettingsView_default.error, role: "status", children: t("invalidChannel") }) : null
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { className: SettingsView_default.section, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: SettingsView_default.sectionHead, children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.sectionTitleGroup, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.stepNum, children: t("stepConfigNum") }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", { className: SettingsView_default.sectionTitle, children: t("stepConfigTitle") }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: SettingsView_default.sectionDesc, children: t("stepConfigDesc") })
        ] })
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.configCard, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.endpointStrip, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.endpointLabel, children: t("endpointLabel") }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { className: SettingsView_default.endpointValue, children: endpointPreview })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.fieldsZone, children: [
          state.channel === "ark-standard" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            import_client2.SettingsValueField,
            {
              id: "pptx-craft-standard-model",
              label: t("standardModelLabel"),
              hint: t("standardModelHint"),
              placeholder: CHANNEL_DEFAULTS["ark-standard"].model,
              overriddenLabel: t("overridden"),
              resetLabel: t("reset"),
              invalidLabel: t("invalidModel"),
              disabled,
              ...state.standardModel,
              onEdit: (text) => {
                props.edit("standardModel", text);
              },
              onReset: () => {
                props.resetField("standardModel");
              }
            }
          ),
          state.channel === "ark-agent-plan" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            import_client2.SettingsValueField,
            {
              id: "pptx-craft-agent-plan-model",
              label: t("agentPlanModelLabel"),
              hint: t("agentPlanModelHint"),
              placeholder: CHANNEL_DEFAULTS["ark-agent-plan"].model,
              overriddenLabel: t("overridden"),
              resetLabel: t("reset"),
              invalidLabel: t("invalidModel"),
              disabled,
              ...state.agentPlanModel,
              onEdit: (text) => {
                props.edit("agentPlanModel", text);
              },
              onReset: () => {
                props.resetField("agentPlanModel");
              }
            }
          ),
          state.channel === "custom" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              import_client2.SettingsValueField,
              {
                id: "pptx-craft-custom-base-url",
                label: t("customBaseUrlLabel"),
                hint: t("customBaseUrlHint"),
                placeholder: "https://ark.example.com/api/v3",
                overriddenLabel: t("overridden"),
                resetLabel: t("reset"),
                invalidLabel: t("invalidCustomBaseUrl"),
                disabled,
                ...state.customBaseUrl,
                onEdit: (text) => {
                  props.edit("customBaseUrl", text);
                },
                onReset: () => {
                  props.resetField("customBaseUrl");
                }
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              import_client2.SettingsValueField,
              {
                id: "pptx-craft-custom-model",
                label: t("customModelLabel"),
                hint: t("customModelHint"),
                overriddenLabel: t("overridden"),
                resetLabel: t("reset"),
                invalidLabel: t("invalidCustomModel"),
                disabled,
                ...state.customModel,
                onEdit: (text) => {
                  props.edit("customModel", text);
                },
                onReset: () => {
                  props.resetField("customModel");
                }
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.vaultZone, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.vaultBanner, children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.vaultIcon, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldLockIcon, {}) }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.vaultHeaderCopy, children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.vaultTitle, children: t("vaultTitle") }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.vaultSubtitle, children: t("vaultScopeHint") })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { className: SettingsView_default.vaultRefBadge, children: credential.ref })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.secretGroup, children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              import_client2.SettingsSecretField,
              {
                id: "pptx-craft-api-key",
                label: t("apiKeyLabel", { ref: credential.ref }),
                hint: t("apiKeyHint", { ref: credential.ref }),
                text: credential.text,
                disabled: !credential.writable || state.saving || credential.clearing,
                configured: credential.configured,
                stateLabel: secretStateLabel,
                onEdit: (text) => {
                  props.edit("apiKey", text);
                }
              }
            ),
            credential.configured && credential.masked || credential.configured && credential.writable ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.vaultFooterRow, children: [
              credential.configured && credential.masked ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.maskedPill, children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.maskedDot, "aria-hidden": "true" }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.maskedText, children: t("apiKeyMasked", { masked: credential.masked }) })
              ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {}),
              credential.configured && credential.writable ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: SettingsView_default.secretActions, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                import_client2.Button,
                {
                  variant: "outline",
                  size: "sm",
                  disabled: state.saving || credential.clearing,
                  onClick: () => {
                    void props.clearCredential();
                  },
                  children: credential.clearing ? t("apiKeyClearing") : t("apiKeyClear")
                }
              ) }) : null
            ] }) : null,
            credential.invalid ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: SettingsView_default.error, role: "status", children: t("apiKeyInvalid") }) : null,
            credential.clearFailed ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: SettingsView_default.error, role: "status", children: t("apiKeyClearFailed") }) : null
          ] })
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", { className: SettingsView_default.pipelineStrip, "aria-label": t("pipelineTitle"), children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.pipelineGrid, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.pipelineCard, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.pipelineHead, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.pipelineTitle, children: t("pipelineZeroToOneTitle") }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.pipelineTag, "data-tone": statusTone, children: statusHeading })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: SettingsView_default.pipelineDesc, children: t("pipelineZeroToOneDesc") })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.pipelineCard, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: SettingsView_default.pipelineHead, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.pipelineTitle, children: t("pipelineOfflineTitle") }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: SettingsView_default.pipelineTag, "data-tone": "ready", children: t("pipelineOfflineBadge") })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: SettingsView_default.offlineNotice, children: t("offlineNotice") })
      ] })
    ] }) })
  ] }) });
}

// src/client/index.ts
var inject = ["slots", "locale", "remote", "remote.credentials", "configForms"];
function apply(ctx) {
  const disposers = [];
  const registerEffect = (fn) => {
    if (typeof ctx.effect === "function") {
      const stop = ctx.effect(() => fn());
      if (typeof stop === "function") {
        disposers.push(stop);
      }
      return;
    }
    const dispose = fn();
    if (typeof dispose === "function") {
      disposers.push(dispose);
    }
  };
  try {
    registerEffect(() => ctx.locale.register(NS, { zh, en }));
    const scope = ctx.configForms.get(HOST_SETTINGS_NS);
    const controller = new PptxCraftSettingsController(scope, ctx);
    registerEffect(() => () => {
      controller.dispose();
    });
    const registerBundleSlot = () => ctx.slots.register(
      {
        name: "plugins.bundle.config",
        key: BUNDLE_PACKAGE_NAME,
        locale: NS,
        inject: () => controller.inject()
      },
      SettingsView
    );
    registerEffect(
      () => typeof ctx.slots.inject === "function" ? ctx.slots.inject("plugins.bundle.config", registerBundleSlot) : registerBundleSlot()
    );
  } catch (error) {
    while (disposers.length > 0) {
      disposers.pop()?.();
    }
    throw error;
  }
  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    while (disposers.length > 0) {
      disposers.pop()?.();
    }
  };
}
if(module.exports&&typeof module.exports==="object"&&!Object.getOwnPropertyDescriptor(module.exports,Symbol.toStringTag)){Object.defineProperty(module.exports,Symbol.toStringTag,{value:`Module`})}return module.exports},meta:()=>({stylesheets:{"src/client/SettingsView.module.css":{text:context=>".pptx_craft_e63b49_studio{display:flex;flex-direction:column;gap:20px}.pptx_craft_e63b49_hero{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:20px;padding:20px 22px;border-radius:14px;border:.5px solid color-mix(in srgb,var(--dsw-alias-state-business-primary) 26%,var(--dsw-alias-border-l3));background:radial-gradient(120% 140% at 100% 0%,color-mix(in srgb,var(--dsw-alias-state-business-primary) 14%,transparent) 0%,transparent 58%),radial-gradient(90% 110% at 0% 100%,color-mix(in srgb,var(--dsw-static-amber-500) 7%,transparent) 0%,transparent 55%),var(--dsw-alias-bg-module-platform);box-shadow:inset 0 1px color-mix(in srgb,var(--dsw-static-neutral-00) 8%,transparent),0 8px 24px -16px #0f172a59}.pptx_craft_e63b49_heroGridBg{position:absolute;inset:0;pointer-events:none;opacity:.28;background-image:linear-gradient(to right,var(--dsw-alias-border-l1) 1px,transparent 1px),linear-gradient(to bottom,var(--dsw-alias-border-l1) 1px,transparent 1px);background-size:28px 28px;mask-image:linear-gradient(110deg,transparent 22%,rgba(0,0,0,.85) 100%);-webkit-mask-image:linear-gradient(110deg,transparent 22%,rgba(0,0,0,.85) 100%)}.pptx_craft_e63b49_heroMain{position:relative;z-index:1;display:flex;align-items:center;gap:16px;min-width:0}.pptx_craft_e63b49_emblem{flex:none;width:48px;height:48px;border-radius:12px;display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-state-business-primary);background:linear-gradient(145deg,color-mix(in srgb,var(--dsw-alias-state-business-primary) 16%,var(--dsw-alias-bg-layer-1)),color-mix(in srgb,var(--dsw-static-violet-400) 8%,var(--dsw-alias-bg-layer-2)));border:.5px solid color-mix(in srgb,var(--dsw-alias-state-business-primary) 32%,var(--dsw-alias-border-l3));box-shadow:inset 0 1px color-mix(in srgb,var(--dsw-static-neutral-00) 14%,transparent),0 6px 14px -8px color-mix(in srgb,var(--dsw-alias-state-business-primary) 45%,transparent)}.pptx_craft_e63b49_emblemSvg{width:28px;height:28px}.pptx_craft_e63b49_heroCopy{display:flex;flex-direction:column;gap:3px;min-width:0}.pptx_craft_e63b49_eyebrow{font-size:10px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--dsw-alias-state-business-primary)}.pptx_craft_e63b49_heroTitle{margin:0;font-size:16px;font-weight:600;letter-spacing:-.015em;line-height:1.3;color:var(--dsw-alias-label-primary)}.pptx_craft_e63b49_heroSubtitle{margin:0;font-size:12.5px;line-height:1.5;color:var(--dsw-alias-label-secondary)}.pptx_craft_e63b49_heroStatusWrap{position:relative;z-index:1;flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:6px}.pptx_craft_e63b49_statusPill{display:inline-flex;align-items:center;gap:7px;padding:5px 11px;border-radius:999px;font-size:12px;font-weight:600;line-height:1.3;border:.5px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary)}.pptx_craft_e63b49_statusPill[data-tone=ready]{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-state-success-primary)}.pptx_craft_e63b49_statusPill[data-tone=pending]{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-state-warn-primary)}.pptx_craft_e63b49_statusDot{width:7px;height:7px;border-radius:50%;background:currentColor;box-shadow:0 0 0 3px color-mix(in srgb,currentColor 20%,transparent)}.pptx_craft_e63b49_statusMeta{display:flex;align-items:center;gap:6px}.pptx_craft_e63b49_refChip{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;padding:2px 7px;border-radius:5px;background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}.pptx_craft_e63b49_statusSub{font-size:11px;color:var(--dsw-alias-label-tertiary)}.pptx_craft_e63b49_section{display:flex;flex-direction:column;gap:12px}.pptx_craft_e63b49_sectionHead{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.pptx_craft_e63b49_sectionTitleGroup{display:flex;align-items:flex-start;gap:10px;min-width:0}.pptx_craft_e63b49_stepNum{flex:none;margin-top:1px;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;font-weight:700;line-height:1;padding:5px 7px;border-radius:6px;letter-spacing:.04em;color:var(--dsw-alias-state-business-primary);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 12%,transparent);border:.5px solid color-mix(in srgb,var(--dsw-alias-state-business-primary) 26%,transparent)}.pptx_craft_e63b49_sectionTitle{margin:0;font-size:14px;font-weight:600;line-height:1.35;color:var(--dsw-alias-label-primary)}.pptx_craft_e63b49_sectionDesc{margin:2px 0 0;font-size:12px;line-height:1.45;color:var(--dsw-alias-label-tertiary)}.pptx_craft_e63b49_badges{display:inline-flex;align-items:center;gap:8px;flex:none}.pptx_craft_e63b49_reset{border:none;background:none;padding:0;font:inherit;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary);cursor:pointer}@media(hover:hover){.pptx_craft_e63b49_reset:hover:not(:disabled){color:var(--dsw-alias-label-primary)}}.pptx_craft_e63b49_reset:disabled{cursor:default;opacity:.5}.pptx_craft_e63b49_channelGrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.pptx_craft_e63b49_channelCard{position:relative;appearance:none;text-align:left;font:inherit;display:flex;flex-direction:column;gap:8px;padding:15px 15px 14px;border-radius:12px;border:.5px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);cursor:pointer;transition:transform .14s ease,border-color .14s ease,background-color .14s ease,box-shadow .14s ease}.pptx_craft_e63b49_channelCard[data-selected=true]{border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 72%,transparent);background:linear-gradient(165deg,color-mix(in srgb,var(--dsw-alias-state-business-primary) 11%,var(--dsw-alias-bg-module-platform)),var(--dsw-alias-bg-module-platform) 68%);box-shadow:inset 0 1px color-mix(in srgb,var(--dsw-alias-state-business-primary) 26%,transparent),0 0 0 1px color-mix(in srgb,var(--dsw-alias-state-business-primary) 24%,transparent),0 8px 20px -14px color-mix(in srgb,var(--dsw-alias-state-business-primary) 55%,transparent)}@media(hover:hover){.pptx_craft_e63b49_channelCard:hover:not(:disabled){transform:translateY(-1px);border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 48%,var(--dsw-alias-border-l4))}}.pptx_craft_e63b49_channelCard:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}.pptx_craft_e63b49_channelCard:disabled{cursor:default;opacity:.62}.pptx_craft_e63b49_channelCardTop{display:flex;align-items:center;gap:8px}.pptx_craft_e63b49_channelIcon{width:30px;height:30px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;flex:none;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l2)}.pptx_craft_e63b49_channelIcon[data-selected=true]{color:var(--dsw-alias-state-business-primary);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 14%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 35%,transparent)}.pptx_craft_e63b49_channelIconSvg{width:16px;height:16px}.pptx_craft_e63b49_channelBadge{font-size:10.5px;font-weight:600;padding:2px 7px;border-radius:999px;background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-tertiary)}.pptx_craft_e63b49_channelBadge[data-selected=true]{color:var(--dsw-alias-state-business-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 30%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 10%,var(--dsw-alias-bg-layer-1))}.pptx_craft_e63b49_radioIndicator{margin-left:auto;width:16px;height:16px;border-radius:50%;border:1.5px solid var(--dsw-alias-border-l4);display:inline-flex;align-items:center;justify-content:center;flex:none}.pptx_craft_e63b49_radioIndicator[data-selected=true]{border-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-state-business-primary)}.pptx_craft_e63b49_radioDot{width:6px;height:6px;border-radius:50%;background:var(--dsw-static-neutral-00)}.pptx_craft_e63b49_channelName{font-size:13.5px;font-weight:600;line-height:1.35;color:var(--dsw-alias-label-primary)}.pptx_craft_e63b49_channelDesc{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary);flex:1}.pptx_craft_e63b49_channelSpecs{display:flex;flex-wrap:wrap;gap:6px;padding-top:4px}.pptx_craft_e63b49_specChip{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:10.5px;padding:2px 6px;border-radius:5px;background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-tertiary)}.pptx_craft_e63b49_configCard{display:flex;flex-direction:column;border-radius:14px;border:.5px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-module-platform);overflow:hidden;box-shadow:inset 0 1px color-mix(in srgb,var(--dsw-static-neutral-00) 5%,transparent)}.pptx_craft_e63b49_endpointStrip{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 18px;border-bottom:.5px solid var(--dsw-alias-border-l2);background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 60%,transparent)}.pptx_craft_e63b49_endpointLabel{flex:none;font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary)}.pptx_craft_e63b49_endpointValue{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pptx_craft_e63b49_fieldsZone{padding:4px 18px 8px}.pptx_craft_e63b49_vaultZone{display:flex;flex-direction:column;gap:4px;padding:14px 18px 16px;border-top:.5px solid var(--dsw-alias-border-l2);background:linear-gradient(180deg,color-mix(in srgb,var(--dsw-alias-state-business-primary) 4%,transparent) 0%,transparent 100%)}.pptx_craft_e63b49_vaultBanner{display:flex;align-items:center;gap:10px;padding-bottom:4px}.pptx_craft_e63b49_vaultIcon{width:28px;height:28px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;flex:none;color:var(--dsw-alias-state-business-primary);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 12%,var(--dsw-alias-bg-layer-1));border:.5px solid color-mix(in srgb,var(--dsw-alias-state-business-primary) 26%,transparent)}.pptx_craft_e63b49_vaultIconSvg{width:15px;height:15px}.pptx_craft_e63b49_vaultHeaderCopy{display:flex;flex-direction:column;min-width:0;flex:1}.pptx_craft_e63b49_vaultTitle{font-size:12.5px;font-weight:600;line-height:1.3;color:var(--dsw-alias-label-primary)}.pptx_craft_e63b49_vaultSubtitle{font-size:11.5px;line-height:1.4;color:var(--dsw-alias-label-tertiary)}.pptx_craft_e63b49_vaultRefBadge{flex:none;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;font-weight:600;padding:3px 8px;border-radius:6px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l2)}.pptx_craft_e63b49_secretGroup{display:flex;flex-direction:column;gap:8px}.pptx_craft_e63b49_vaultFooterRow{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-top:2px}.pptx_craft_e63b49_maskedPill{display:inline-flex;align-items:center;gap:7px;padding:4px 10px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,var(--dsw-alias-bg-layer-1));border:.5px solid color-mix(in srgb,var(--dsw-alias-state-success-primary) 30%,transparent)}.pptx_craft_e63b49_maskedDot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-success-primary)}.pptx_craft_e63b49_maskedText{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11.5px;color:var(--dsw-alias-label-primary)}.pptx_craft_e63b49_secretActions{display:flex;align-items:center;gap:8px}.pptx_craft_e63b49_error{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-state-error-primary)}.pptx_craft_e63b49_pipelineStrip{display:flex;flex-direction:column}.pptx_craft_e63b49_pipelineGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.pptx_craft_e63b49_pipelineCard{display:flex;flex-direction:column;gap:6px;padding:13px 16px;border-radius:12px;border:.5px solid var(--dsw-alias-border-l2);background:color-mix(in srgb,var(--dsw-alias-bg-module-platform) 72%,transparent)}.pptx_craft_e63b49_pipelineHead{display:flex;align-items:center;justify-content:space-between;gap:8px}.pptx_craft_e63b49_pipelineTitle{font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-primary)}.pptx_craft_e63b49_pipelineTag{flex:none;font-size:10.5px;font-weight:600;padding:2px 8px;border-radius:999px;background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}.pptx_craft_e63b49_pipelineTag[data-tone=ready]{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 34%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,var(--dsw-alias-bg-layer-1))}.pptx_craft_e63b49_pipelineTag[data-tone=pending]{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 34%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,var(--dsw-alias-bg-layer-1))}.pptx_craft_e63b49_pipelineDesc,.pptx_craft_e63b49_offlineNotice{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary)}@media(max-width:720px){.pptx_craft_e63b49_hero{flex-direction:column;align-items:flex-start}.pptx_craft_e63b49_heroStatusWrap{align-items:flex-start}.pptx_craft_e63b49_channelGrid,.pptx_craft_e63b49_pipelineGrid{grid-template-columns:1fr}.pptx_craft_e63b49_endpointStrip{flex-direction:column;align-items:flex-start;gap:4px}.pptx_craft_e63b49_endpointValue{max-width:100%}}"}}})});
