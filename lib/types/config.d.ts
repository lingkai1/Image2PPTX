import Schema from '@deepseek-ai/schemastery';
import { type ChannelMode, type PptxCraftConfigValues } from './types.ts';
export interface ResolvedChannelEndpoint {
    readonly channel: ChannelMode;
    readonly url: string;
    readonly model: string;
    readonly credentialRef: string;
}
export declare const Config: Schema<{
    channel?: "ark-standard" | "ark-agent-plan" | "custom" | undefined;
    standardModel?: string | undefined;
    agentPlanModel?: string | undefined;
    customBaseUrl?: string | undefined;
    customModel?: string | undefined;
}, {
    channel: import("@deepseek-ai/cordis").Volatile<"ark-standard" | "ark-agent-plan" | "custom">;
    standardModel: import("@deepseek-ai/cordis").Volatile<string>;
    agentPlanModel: import("@deepseek-ai/cordis").Volatile<string>;
    customBaseUrl: import("@deepseek-ai/cordis").Volatile<string>;
    customModel: import("@deepseek-ai/cordis").Volatile<string>;
}, "plain">;
/** Resolve active Seedream endpoint URL, model, and credential ref from config values. */
export declare function resolveChannelEndpoint(values: PptxCraftConfigValues): ResolvedChannelEndpoint;
