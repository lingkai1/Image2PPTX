import type { Volatile } from '@deepseek-ai/cordis';
export type ChannelMode = 'ark-standard' | 'ark-agent-plan' | 'custom';
export type PptxCraftConfigValues = {
    channel: ChannelMode;
    standardModel: string;
    agentPlanModel: string;
    customBaseUrl: string;
    customModel: string;
};
export type PptxCraftConfig = {
    readonly channel: Volatile<ChannelMode>;
    readonly standardModel: Volatile<string>;
    readonly agentPlanModel: Volatile<string>;
    readonly customBaseUrl: Volatile<string>;
    readonly customModel: Volatile<string>;
};
export declare const DEFAULT_IMAGE_SIZE = "2048x1152";
export declare const SEEDREAM_TIMEOUT_MS = 300000;
export declare const MAX_REFERENCE_IMAGE_BYTES: number;
export declare const CHANNEL_DEFAULTS: {
    readonly 'ark-standard': {
        readonly url: "https://ark.cn-beijing.volces.com/api/v3/images/generations";
        readonly model: "doubao-seedream-5-5-261028";
    };
    readonly 'ark-agent-plan': {
        readonly url: "https://ark.cn-beijing.volces.com/api/plan/v3/images/generations";
        readonly model: "doubao-seedream-5.5";
    };
    readonly custom: {
        readonly url: "";
        readonly model: "";
    };
};
export declare const CHANNEL_CREDENTIAL_REFS: {
    readonly 'ark-standard': "ARK_API_KEY";
    readonly 'ark-agent-plan': "ARK_AGENT_API_KEY";
    readonly custom: "PPTX_CRAFT_API_KEY";
};
