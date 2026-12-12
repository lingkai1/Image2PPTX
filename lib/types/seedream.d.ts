export type SupportedImageMime = 'image/png' | 'image/jpeg' | 'image/webp';
export interface SeedreamReferenceImage {
    readonly bytes: Uint8Array;
    readonly mime: SupportedImageMime;
}
export interface SeedreamRequestParams {
    readonly endpointUrl: string;
    readonly model: string;
    readonly apiKey: string;
    readonly prompt: string;
    readonly size?: string;
    readonly referenceImage?: SeedreamReferenceImage;
    readonly signal?: AbortSignal;
    readonly timeoutMs?: number;
    readonly fetchImpl?: typeof fetch;
}
export interface SeedreamImageResult {
    readonly pngBytes: Uint8Array;
    readonly width: number;
    readonly height: number;
}
/** Detect PNG, JPEG, or WebP from leading file magic bytes. */
export declare function detectImageMime(bytes: Uint8Array): SupportedImageMime | undefined;
/** Validate PNG signature and IHDR chunk header, returning positive image dimensions. */
export declare function parsePngDimensions(bytes: Uint8Array): {
    width: number;
    height: number;
} | undefined;
/** Issue a single Seedream 5.5 image-generation POST with zero automatic retries. */
export declare function requestSeedreamImage(params: SeedreamRequestParams): Promise<SeedreamImageResult>;
