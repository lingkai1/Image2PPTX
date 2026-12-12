import { HarnessError } from '@deepseek-ai/dsh-error'

export type PptxCraftErrorCode =
  | 'INVALID_CONFIG'
  | 'MISSING_API_KEY'
  | 'INVALID_API_KEY'
  | 'OUTPUT_EXISTS'
  | 'INVALID_REFERENCE_IMAGE'
  | 'SEEDREAM_REQUEST_FAILED'
  | 'INVALID_PNG_RESPONSE'

/** Domain error carrying a stable machine-routable code for pptx_craft. */
export class PptxCraftError extends HarnessError {
  declare readonly code: PptxCraftErrorCode

  constructor(message: string, code: PptxCraftErrorCode, options?: ErrorOptions) {
    super(message, code, options)
  }
}
