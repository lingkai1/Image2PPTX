import type { Context } from '@deepseek-ai/cordis'
import { Config } from './config.ts'
import { registerGenerateImageTool } from './image-tool.ts'
import { registerPptxCraftSkill } from './skill-provider.ts'
import type { PptxCraftConfig } from './types.ts'

export const name = 'pptx-craft'
// Cordis v4 treats every inject key as required; resolveCredentialRef reads ctx.get('credentials') optionally.
export const inject = ['skills', 'tools', 'fs']
export { Config }

/** Host Cordis plugin entrypoint registering the pptx-craft skill and image-generation tool. */
export function apply(ctx: Context, config: PptxCraftConfig): void {
  registerPptxCraftSkill(ctx)
  registerGenerateImageTool(ctx, config)
}
