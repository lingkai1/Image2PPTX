import type { Context } from '@deepseek-ai/cordis';
export declare const SKILL_NAME = "pptx-craft";
export declare const SUB_SKILL_NAMES: readonly ["slide-imagegen", "hw-style-imagegen", "pptx-ready-svg", "svg2pptx"];
export type SubSkillName = (typeof SUB_SKILL_NAMES)[number];
export declare function registerPptxCraftSkill(ctx: Context, assetRoot?: string): void;
