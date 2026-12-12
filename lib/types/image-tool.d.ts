import type { Context } from '@deepseek-ai/cordis';
import { type PptxCraftConfig } from './types.ts';
export declare const GENERATE_IMAGE_TOOL_NAME = "pptx_craft_generate_image";
/** Register the `pptx_craft_generate_image` Host tool on `ctx.tools`. */
export declare function registerGenerateImageTool(ctx: Context, config: PptxCraftConfig, deps?: {
    fetchImpl?: typeof fetch;
}): void;
