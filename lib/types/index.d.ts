import type { Context } from '@deepseek-ai/cordis';
import { Config } from './config.ts';
import type { PptxCraftConfig } from './types.ts';
export declare const name = "pptx-craft";
export declare const inject: string[];
export { Config };
/** Host Cordis plugin entrypoint registering the pptx-craft skill and image-generation tool. */
export declare function apply(ctx: Context, config: PptxCraftConfig): void;
