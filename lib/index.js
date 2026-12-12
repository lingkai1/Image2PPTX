// src/config.ts
import Schema from "@deepseek-ai/schemastery";

// src/errors.ts
import { HarnessError } from "@deepseek-ai/dsh-error";
var PptxCraftError = class extends HarnessError {
  constructor(message, code, options) {
    super(message, code, options);
  }
};

// src/types.ts
var DEFAULT_IMAGE_SIZE = "2048x1152";
var SEEDREAM_TIMEOUT_MS = 3e5;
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

// src/config.ts
var Config = Schema.object({
  channel: Schema.union([
    Schema.const("ark-standard").description("Volcengine Ark Standard API (pay-as-you-go / endpoint)"),
    Schema.const("ark-agent-plan").description("Volcengine Ark Agent Plan"),
    Schema.const("custom").description("Custom Seedream-compatible endpoint")
  ]).default("ark-standard").description("Volcengine Ark Seedream 5.5 channel preset.").volatile(),
  standardModel: Schema.string().default(CHANNEL_DEFAULTS["ark-standard"].model).description("Model ID or endpoint ID (ep-...) for Ark Standard.").volatile(),
  agentPlanModel: Schema.string().default(CHANNEL_DEFAULTS["ark-agent-plan"].model).description("Model name for Ark Agent Plan.").volatile(),
  customBaseUrl: Schema.string().default("").description("Base URL for a custom Seedream-compatible endpoint.").volatile(),
  customModel: Schema.string().default("").description("Model ID for a custom Seedream-compatible endpoint.").volatile()
});
var IMAGES_GENERATIONS_SUFFIX = "/images/generations";
function normalizeCustomEndpointUrl(rawBaseUrl) {
  const trimmed = rawBaseUrl.trim();
  if (!trimmed) {
    throw new PptxCraftError(
      'Custom base URL must not be empty when channel is set to "custom".',
      "INVALID_CONFIG"
    );
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch (error) {
    throw new PptxCraftError("Custom base URL must be a valid http: or https: URL.", "INVALID_CONFIG", {
      cause: error
    });
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new PptxCraftError(
      `Custom base URL must use http: or https: protocol (received "${parsed.protocol}").`,
      "INVALID_CONFIG"
    );
  }
  if (parsed.username || parsed.password) {
    throw new PptxCraftError("Custom base URL must not embed credentials in the URL.", "INVALID_CONFIG");
  }
  let basePath = parsed.pathname.replace(/\/+$/, "");
  while (basePath.endsWith(IMAGES_GENERATIONS_SUFFIX)) {
    basePath = basePath.slice(0, -IMAGES_GENERATIONS_SUFFIX.length);
  }
  parsed.pathname = `${basePath}${IMAGES_GENERATIONS_SUFFIX}`;
  parsed.hash = "";
  return parsed.toString();
}
function resolvePresetEndpoint(channel, rawModel) {
  const model = (rawModel ?? "").trim();
  if (!model) {
    throw new PptxCraftError(`Model ID must not be empty for channel "${channel}".`, "INVALID_CONFIG");
  }
  return {
    channel,
    url: CHANNEL_DEFAULTS[channel].url,
    model,
    credentialRef: CHANNEL_CREDENTIAL_REFS[channel]
  };
}
function resolveChannelEndpoint(values) {
  switch (values.channel) {
    case "ark-standard":
      return resolvePresetEndpoint("ark-standard", values.standardModel);
    case "ark-agent-plan":
      return resolvePresetEndpoint("ark-agent-plan", values.agentPlanModel);
    case "custom": {
      const model = (values.customModel ?? "").trim();
      if (!model) {
        throw new PptxCraftError(
          'Custom model ID must not be empty when channel is set to "custom".',
          "INVALID_CONFIG"
        );
      }
      return {
        channel: "custom",
        url: normalizeCustomEndpointUrl(values.customBaseUrl ?? ""),
        model,
        credentialRef: CHANNEL_CREDENTIAL_REFS.custom
      };
    }
    default:
      throw new PptxCraftError(`Unsupported channel mode: ${String(values.channel)}`, "INVALID_CONFIG");
  }
}

// src/image-tool.ts
import { randomBytes } from "node:crypto";
import { link, mkdir, rename, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { credentialRef } from "@deepseek-ai/dsh-credentials";
import { FsError } from "@deepseek-ai/dsh-fs";
import { defineTool, ToolArgsError } from "@deepseek-ai/dsh-tools";

// src/seedream.ts
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
var PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
var IHDR_CHUNK_TYPE = [73, 72, 68, 82];
var LEGAL_API_KEY = /^[\x21-\x7E]+$/;
var STRICT_BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{4})$/;
function matchesBytes(bytes, offset, expected) {
  if (bytes.length < offset + expected.length) {
    return false;
  }
  for (let i = 0; i < expected.length; i++) {
    if (bytes[offset + i] !== expected[i]) {
      return false;
    }
  }
  return true;
}
function detectImageMime(bytes) {
  if (matchesBytes(bytes, 0, PNG_SIGNATURE)) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) {
    return "image/jpeg";
  }
  if (bytes.length >= 12 && matchesBytes(bytes, 0, [82, 73, 70, 70]) && // RIFF
  matchesBytes(bytes, 8, [87, 69, 66, 80])) {
    return "image/webp";
  }
  return void 0;
}
function parsePngDimensions(bytes) {
  if (bytes.length < 24 || !matchesBytes(bytes, 0, PNG_SIGNATURE)) {
    return void 0;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(8, false) !== 13 || !matchesBytes(bytes, 12, IHDR_CHUNK_TYPE)) {
    return void 0;
  }
  const width = view.getUint32(16, false);
  const height = view.getUint32(20, false);
  if (width <= 0 || height <= 0) {
    return void 0;
  }
  return { width, height };
}
function collectSecrets(rawKey, trimmedKey) {
  const candidates = /* @__PURE__ */ new Set([rawKey, trimmedKey, encodeURIComponent(trimmedKey)]);
  return [...candidates].filter((s) => s.length > 0).sort((a, b) => b.length - a.length);
}
function redactSecrets(text, secrets) {
  let sanitized = text;
  for (const secret of secrets) {
    if (sanitized.includes(secret)) {
      sanitized = sanitized.replaceAll(secret, "[REDACTED]");
    }
  }
  return sanitized;
}
function extractUpstreamErrorMessage(rawText, secrets) {
  let detail = rawText;
  try {
    const parsed = JSON.parse(rawText);
    if (parsed && typeof parsed === "object") {
      if (typeof parsed.error === "string") {
        detail = parsed.error;
      } else if (parsed.error && typeof parsed.error === "object" && "message" in parsed.error) {
        const msg = parsed.error.message;
        if (typeof msg === "string") {
          detail = msg;
        }
      } else if (typeof parsed.message === "string") {
        detail = parsed.message;
      }
    }
  } catch {
  }
  const compact = redactSecrets(detail, secrets).replace(/\s+/g, " ").trim();
  return compact.slice(0, 400);
}
function formatHttpStatusError(status, rawBody, secrets) {
  const detail = extractUpstreamErrorMessage(rawBody, secrets);
  const suffix = detail ? `: ${detail}` : "";
  if (status === 401 || status === 403 || status === 404) {
    return `Seedream API returned HTTP ${status} (verify the selected channel preset, model/endpoint ID, and API key)${suffix}`;
  }
  return `Seedream API returned HTTP ${status}${suffix}`;
}
function decodeStrictBase64(value) {
  if (!STRICT_BASE64.test(value)) {
    throw new PptxCraftError("Seedream API returned invalid base64 image data.", "INVALID_PNG_RESPONSE");
  }
  return new Uint8Array(Buffer.from(value, "base64"));
}
function validatePngPayload(bytes) {
  if (detectImageMime(bytes) !== "image/png") {
    throw new PptxCraftError("Seedream API response is not a valid PNG image.", "INVALID_PNG_RESPONSE");
  }
  const dims = parsePngDimensions(bytes);
  if (!dims) {
    throw new PptxCraftError("Seedream API response PNG header is missing valid IHDR dimensions.", "INVALID_PNG_RESPONSE");
  }
  return { pngBytes: bytes, width: dims.width, height: dims.height };
}
function validateRequestParams(params) {
  let parsedEndpoint;
  try {
    parsedEndpoint = new URL(params.endpointUrl);
  } catch (error) {
    throw new PptxCraftError("Seedream endpoint URL is invalid.", "INVALID_CONFIG", { cause: error });
  }
  if (parsedEndpoint.protocol !== "http:" && parsedEndpoint.protocol !== "https:") {
    throw new PptxCraftError(
      `Seedream endpoint URL must use http: or https: protocol (received "${parsedEndpoint.protocol}").`,
      "INVALID_CONFIG"
    );
  }
  const model = params.model.trim();
  if (!model) {
    throw new PptxCraftError("Seedream model ID must not be empty.", "INVALID_CONFIG");
  }
  if (!params.prompt.trim()) {
    throw new PptxCraftError("Seedream prompt must not be empty.", "INVALID_CONFIG");
  }
  const trimmedKey = params.apiKey.trim();
  if (!trimmedKey) {
    throw new PptxCraftError("API key is empty.", "INVALID_API_KEY");
  }
  if (!LEGAL_API_KEY.test(trimmedKey)) {
    throw new PptxCraftError(
      "API key contains whitespace or characters that are unsafe for HTTP headers.",
      "INVALID_API_KEY"
    );
  }
  return {
    endpointUrl: parsedEndpoint.toString(),
    model,
    trimmedKey,
    secrets: collectSecrets(params.apiKey, trimmedKey)
  };
}
function assertHttpsUrl(rawUrl, label) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new PptxCraftError(`${label} is invalid.`, "INVALID_PNG_RESPONSE");
  }
  if (parsed.protocol !== "https:") {
    throw new PptxCraftError(
      `${label} must use https: protocol (received "${parsed.protocol}").`,
      "INVALID_PNG_RESPONSE"
    );
  }
  return parsed;
}
async function resolveResponseBytes(payload, secrets, fetchFn, signal) {
  if (!payload || typeof payload !== "object") {
    throw new PptxCraftError("Seedream API returned an unexpected JSON payload.", "INVALID_PNG_RESPONSE");
  }
  if ("error" in payload && payload.error) {
    const detail = extractUpstreamErrorMessage(JSON.stringify(payload.error), secrets);
    throw new PptxCraftError(`Seedream API returned an error: ${detail || "unknown error"}`, "SEEDREAM_REQUEST_FAILED");
  }
  const data = "data" in payload ? payload.data : void 0;
  if (!Array.isArray(data) || data.length === 0 || !data[0] || typeof data[0] !== "object") {
    throw new PptxCraftError("Seedream API response did not include any image entry.", "INVALID_PNG_RESPONSE");
  }
  const entry = data[0];
  if (typeof entry.b64_json === "string" && entry.b64_json.length > 0) {
    return decodeStrictBase64(entry.b64_json);
  }
  if (typeof entry.url === "string" && entry.url.length > 0) {
    const fallbackUrl = assertHttpsUrl(entry.url, "Seedream fallback image URL");
    const imgResponse = await fetchFn(fallbackUrl.toString(), { method: "GET", signal });
    if (imgResponse.url) {
      assertHttpsUrl(imgResponse.url, "Seedream fallback image redirect URL");
    }
    if (!imgResponse.ok) {
      throw new PptxCraftError(
        `Failed to download Seedream fallback image (HTTP ${imgResponse.status}).`,
        "INVALID_PNG_RESPONSE"
      );
    }
    return new Uint8Array(await imgResponse.arrayBuffer());
  }
  throw new PptxCraftError("Seedream API response entry contained neither b64_json nor url.", "INVALID_PNG_RESPONSE");
}
async function requestSeedreamImage(params) {
  const { endpointUrl, model, trimmedKey, secrets } = validateRequestParams(params);
  const fetchFn = params.fetchImpl ?? globalThis.fetch;
  const timeoutMs = params.timeoutMs ?? SEEDREAM_TIMEOUT_MS;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combinedSignal = params.signal ? AbortSignal.any([params.signal, timeoutSignal]) : timeoutSignal;
  const requestBody = {
    model,
    prompt: params.prompt,
    size: params.size?.trim() || DEFAULT_IMAGE_SIZE,
    output_format: "png",
    response_format: "b64_json",
    watermark: false
  };
  if (params.referenceImage) {
    const { bytes, mime } = params.referenceImage;
    const b64 = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("base64");
    requestBody.image = `data:${mime};base64,${b64}`;
  }
  try {
    const response = await fetchFn(endpointUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${trimmedKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(requestBody),
      signal: combinedSignal
    });
    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      throw new PptxCraftError(
        formatHttpStatusError(response.status, errorBody, secrets),
        "SEEDREAM_REQUEST_FAILED"
      );
    }
    const rawText = await response.text();
    let payload;
    try {
      payload = JSON.parse(rawText);
    } catch {
      throw new PptxCraftError("Seedream API returned invalid JSON.", "SEEDREAM_REQUEST_FAILED");
    }
    const imageBytes = await resolveResponseBytes(payload, secrets, fetchFn, combinedSignal);
    return validatePngPayload(imageBytes);
  } catch (error) {
    if (params.signal?.aborted) {
      throw params.signal.reason !== void 0 ? params.signal.reason : error;
    }
    if (error instanceof Error && error.name === "AbortError") {
      throw error;
    }
    if (timeoutSignal.aborted || error instanceof Error && error.name === "TimeoutError") {
      throw new PptxCraftError(`Seedream image request timed out after ${timeoutMs}ms.`, "SEEDREAM_REQUEST_FAILED");
    }
    if (error instanceof PptxCraftError) {
      throw error;
    }
    const detail = redactSecrets(errorMessage(error), secrets);
    throw new PptxCraftError(`Seedream image request failed: ${detail}`, "SEEDREAM_REQUEST_FAILED");
  }
}

// src/image-tool.ts
var GENERATE_IMAGE_TOOL_NAME = "pptx_craft_generate_image";
var CHANNELS = ["ark-standard", "ark-agent-plan", "custom"];
function outputExistsError(displayPath, cause) {
  return new PptxCraftError(
    `Output path already exists: ${displayPath}. Pass overwrite: true to replace it.`,
    "OUTPUT_EXISTS",
    cause !== void 0 ? { cause } : void 0
  );
}
function hasFsErrorCode(error, ...codes) {
  if (error instanceof FsError) {
    return codes.includes(error.code);
  }
  if (error && typeof error === "object" && "code" in error) {
    const code = error.code;
    return typeof code === "string" && codes.includes(code);
  }
  return false;
}
function snapshotChannelEndpoint(config) {
  return resolveChannelEndpoint({
    channel: config.channel.get(),
    standardModel: config.standardModel.get(),
    agentPlanModel: config.agentPlanModel.get(),
    customBaseUrl: config.customBaseUrl.get(),
    customModel: config.customModel.get()
  });
}
function assertValidArgs(args) {
  const violations = [];
  if (typeof args.promptFilePath !== "string" || !args.promptFilePath.trim()) {
    violations.push("promptFilePath must be a non-empty string");
  }
  if (typeof args.outputPath !== "string" || !args.outputPath.trim()) {
    violations.push("outputPath must be a non-empty string");
  }
  if (args.referenceImagePath !== void 0 && (typeof args.referenceImagePath !== "string" || !args.referenceImagePath.trim())) {
    violations.push("referenceImagePath must be a non-empty string when provided");
  }
  if (violations.length > 0) {
    throw new ToolArgsError(violations);
  }
}
async function sessionResolveOptions(ctx, exec) {
  const workingDirectory = ctx.get?.("workingDirectory");
  const cwd = exec.agent !== void 0 && typeof workingDirectory?.ensure === "function" ? await workingDirectory.ensure(exec.agent, exec.signal) : void 0;
  return cwd !== void 0 ? { cwd, signal: exec.signal } : { signal: exec.signal };
}
async function loadReferenceImage(ctx, referenceImagePath, resolveOptions) {
  const refTarget = await ctx.fs.resolve(referenceImagePath, resolveOptions);
  let bytes;
  try {
    bytes = await ctx.fs.readBytes(refTarget, resolveOptions.signal, MAX_REFERENCE_IMAGE_BYTES);
  } catch (error) {
    if (hasFsErrorCode(error, "FS_TOO_LARGE")) {
      throw new PptxCraftError(
        `Reference image exceeds ${MAX_REFERENCE_IMAGE_BYTES} byte limit: ${refTarget.displayPath}`,
        "INVALID_REFERENCE_IMAGE",
        { cause: error }
      );
    }
    throw error;
  }
  if (bytes.byteLength > MAX_REFERENCE_IMAGE_BYTES) {
    throw new PptxCraftError(
      `Reference image exceeds ${MAX_REFERENCE_IMAGE_BYTES} byte limit: ${refTarget.displayPath}`,
      "INVALID_REFERENCE_IMAGE"
    );
  }
  const mime = detectImageMime(bytes);
  if (!mime) {
    throw new PptxCraftError(
      `Reference image must be a valid PNG, JPEG, or WebP file: ${refTarget.displayPath}`,
      "INVALID_REFERENCE_IMAGE"
    );
  }
  return { bytes, mime };
}
var PRINTABLE_ASCII_RE = /^[\x21-\x7E]+$/;
async function resolveCredentialValue(ctx, refName) {
  const credentials = ctx.get?.("credentials");
  if (credentials !== void 0) {
    const hit = await credentials.resolve(credentialRef(refName));
    return hit?.value;
  }
  const envValue = process.env[refName];
  return envValue === void 0 || envValue === "" ? void 0 : envValue;
}
function validateApiKey(raw) {
  const value = raw.trim();
  if (!value) {
    return { ok: false, reason: "empty" };
  }
  if (!PRINTABLE_ASCII_RE.test(value)) {
    return { ok: false, reason: "illegalCharacters" };
  }
  return { ok: true, value };
}
async function resolveValidatedApiKey(ctx, channel, credentialRefName) {
  const rawApiKey = await resolveCredentialValue(ctx, credentialRefName);
  if (rawApiKey === void 0) {
    throw new PptxCraftError(
      `Missing API key for channel "${channel}" (credential "${credentialRefName}"). Please open Plugin Manager \u2192 pptx_craft, configure your API key for "${channel}", and reply "\u7EE7\u7EED" to continue.`,
      "MISSING_API_KEY"
    );
  }
  const normalized = validateApiKey(rawApiKey);
  if (!normalized.ok) {
    const detail = normalized.reason === "empty" ? "is empty or whitespace-only" : "contains characters that are unsafe for HTTP headers";
    throw new PptxCraftError(
      `Configured API key for channel "${channel}" (credential "${credentialRefName}") ${detail}. Please update it in Plugin Manager \u2192 pptx_craft.`,
      "INVALID_API_KEY"
    );
  }
  return normalized.value;
}
async function writeLocalPngAtomically(ctx, outputTarget, pngBytes, overwrite, signal) {
  signal.throwIfAborted();
  const localPath = ctx.fs.processPath(outputTarget);
  const hostMapper = ctx.fs.processPathFromHostPath;
  if (typeof hostMapper === "function") {
    const mapped = hostMapper.call(ctx.fs, localPath);
    if (mapped !== localPath) {
      throw new FsError(
        `Cannot write binary PNG to a non-local filesystem without FileSystem.writeBytes: ${outputTarget.displayPath}`,
        "FS_IO_ERROR"
      );
    }
  }
  const parentDir = dirname(localPath);
  await mkdir(parentDir, { recursive: true });
  const tempPath = join(parentDir, `.pptx-craft-${process.pid}-${randomBytes(8).toString("hex")}.tmp`);
  let tempCreated = false;
  try {
    await writeFile(tempPath, pngBytes, { flag: "wx", signal });
    tempCreated = true;
    if (overwrite) {
      await rename(tempPath, localPath);
      tempCreated = false;
    } else {
      try {
        await link(tempPath, localPath);
      } catch (error) {
        if (hasFsErrorCode(error, "EEXIST")) {
          throw outputExistsError(outputTarget.displayPath, error);
        }
        throw error;
      }
      await unlink(tempPath);
      tempCreated = false;
    }
  } finally {
    if (tempCreated) {
      await unlink(tempPath).catch(() => void 0);
    }
  }
}
async function writeOutputPng(ctx, outputTarget, pngBytes, overwrite, signal) {
  if (typeof ctx.fs.writeBytes === "function") {
    const writeIntent = overwrite ? void 0 : { kind: "createIfAbsent" };
    try {
      await ctx.fs.writeBytes(outputTarget, pngBytes, writeIntent, signal);
      return;
    } catch (error) {
      if (!overwrite && hasFsErrorCode(error, "FS_NOT_OBSERVED", "FS_ALREADY_EXISTS")) {
        throw outputExistsError(outputTarget.displayPath, error);
      }
      throw error;
    }
  }
  await writeLocalPngAtomically(ctx, outputTarget, pngBytes, overwrite, signal);
}
function registerGenerateImageTool(ctx, config, deps) {
  const tool = defineTool({
    name: GENERATE_IMAGE_TOOL_NAME,
    description: "Generate a 16:9 slide PNG image from a UTF-8 prompt file using the configured Volcengine Ark Seedream 5.5 channel, optionally guided by a reference image, and write the PNG atomically to outputPath.",
    parameters: {
      promptFilePath: {
        type: "string",
        required: true,
        description: "Workspace path to the UTF-8 prompt file (e.g., generated by compose_prompt.py)."
      },
      outputPath: {
        type: "string",
        required: true,
        description: "Workspace destination path for the generated PNG file."
      },
      referenceImagePath: {
        type: "string",
        description: "Optional workspace path to a PNG, JPEG, or WebP reference image (max 15 MiB) for revision."
      },
      size: {
        type: "string",
        default: DEFAULT_IMAGE_SIZE,
        description: `Optional image dimensions (default "${DEFAULT_IMAGE_SIZE}").`
      },
      overwrite: {
        type: "boolean",
        default: false,
        description: "Set true to replace an existing file at outputPath (default false)."
      }
    },
    output: {
      schema: {
        type: "object",
        additionalProperties: false,
        properties: {
          outputPath: { type: "string", required: true },
          width: { type: "integer", required: true },
          height: { type: "integer", required: true },
          channel: { type: "string", enum: CHANNELS, required: true },
          model: { type: "string", required: true }
        }
      },
      render(_args, value) {
        return [
          {
            type: "text",
            text: `Generated ${value.width}x${value.height} PNG at ${value.outputPath} (channel: ${value.channel}, model: ${value.model}).`
          }
        ];
      }
    },
    async execute(args, exec) {
      exec.signal?.throwIfAborted();
      assertValidArgs(args);
      const endpoint = snapshotChannelEndpoint(config);
      const resolveOptions = await sessionResolveOptions(ctx, exec);
      const [promptTarget, outputTarget] = await Promise.all([
        ctx.fs.resolve(args.promptFilePath, resolveOptions),
        ctx.fs.resolve(args.outputPath, resolveOptions)
      ]);
      const existingOutput = await ctx.fs.stat(outputTarget, exec.signal);
      if (existingOutput !== void 0 && existingOutput.type !== "file") {
        throw new FsError(`Output path is not a regular file: ${outputTarget.displayPath}`, "FS_NOT_REGULAR_FILE");
      }
      if (existingOutput !== void 0 && args.overwrite !== true) {
        throw outputExistsError(outputTarget.displayPath);
      }
      const rawPrompt = await ctx.fs.readText(promptTarget, exec.signal);
      const prompt = rawPrompt.trim();
      if (!prompt) {
        throw new ToolArgsError([`Prompt file is empty: ${promptTarget.displayPath}`]);
      }
      const referenceImage = args.referenceImagePath !== void 0 ? await loadReferenceImage(ctx, args.referenceImagePath, resolveOptions) : void 0;
      const apiKey = await resolveValidatedApiKey(ctx, endpoint.channel, endpoint.credentialRef);
      const result = await requestSeedreamImage({
        endpointUrl: endpoint.url,
        model: endpoint.model,
        apiKey,
        prompt,
        size: args.size,
        referenceImage,
        signal: exec.signal,
        fetchImpl: deps?.fetchImpl
      });
      await writeOutputPng(ctx, outputTarget, result.pngBytes, args.overwrite === true, exec.signal);
      return {
        outputPath: ctx.fs.processPath(outputTarget),
        width: result.width,
        height: result.height,
        channel: endpoint.channel,
        model: endpoint.model
      };
    }
  });
  ctx.tools.register(tool);
}

// src/skill-provider.ts
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname as dirname2, join as join2, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BUNDLED_SKILL_RANK
} from "@deepseek-ai/dsh-skill";
var SKILL_NAME = "pptx-craft";
var SUB_SKILL_NAMES = [
  "slide-imagegen",
  "hw-style-imagegen",
  "pptx-ready-svg",
  "svg2pptx"
];
var DSH_SLIDE_IMAGEGEN_OVERRIDE = `> **DSH Host Override:** Ignore the Codex / \`openai-compatible-imagegen\` bullets in Runtime Dispatch below. In DSH, author UTF-8 \`prompt.txt\` directly using the labeled schema below and generate or revise images exclusively via the \`pptx_craft_generate_image\` tool (\`promptFilePath\`, \`outputPath\`, optional \`referenceImagePath\`, default \`size: "2048x1152"\`).

`;
var DSH_HW_IMAGEGEN_OVERRIDE = `> **DSH Host Override:** Ignore the Runtime Dispatch section below (\`imagegen\` / \`openai-compatible-imagegen\`). In DSH, generate and revise images exclusively via the \`pptx_craft_generate_image\` tool (\`promptFilePath\`, \`outputPath\`, optional \`referenceImagePath\`, default \`size: "2048x1152"\`), and run \`scripts/compose_prompt.py\` with the Python executable resolved by \`pptx-craft\` (\`load_workspace_dependencies\` if available, else Python 3.10+).

`;
function contentPrefixForSubSkill(subName) {
  if (subName === "slide-imagegen") {
    return DSH_SLIDE_IMAGEGEN_OVERRIDE;
  }
  if (subName === "hw-style-imagegen") {
    return DSH_HW_IMAGEGEN_OVERRIDE;
  }
  return void 0;
}
function resolveDefaultAssetRoot() {
  const currentDir = dirname2(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(currentDir, "..", "assets"),
    resolve(currentDir, "../..", "assets")
  ];
  for (const candidate of candidates) {
    if (existsSync(join2(candidate, SKILL_NAME, "SKILL.md"))) {
      return candidate;
    }
  }
  return candidates[0];
}
function unquoteYamlScalar(raw) {
  const trimmed = raw.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"') || trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}
function parseSkillMarkdown(raw, skillFilePath) {
  const normalized = raw.replace(/\r\n/g, "\n");
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(normalized);
  if (!match) {
    throw new Error(`Missing YAML frontmatter in skill file: ${skillFilePath}`);
  }
  const [, frontmatter, body] = match;
  let description = "";
  for (const line of frontmatter.split("\n")) {
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!kv) {
      continue;
    }
    const [, key, value] = kv;
    if (key === "description") {
      description = unquoteYamlScalar(value);
    }
  }
  if (!description) {
    throw new Error(`Missing description in skill frontmatter: ${skillFilePath}`);
  }
  return {
    description,
    content: body.replace(/^\n+/, "")
  };
}
function buildEntrySpecs(resolvedAssetRoot) {
  const specs = [
    {
      name: SKILL_NAME,
      skillFilePath: join2(resolvedAssetRoot, SKILL_NAME, "SKILL.md"),
      resourceBaseDir: resolvedAssetRoot,
      invocation: { modelInvocable: true, userInvocable: true }
    }
  ];
  for (const subName of SUB_SKILL_NAMES) {
    const subDir = join2(resolvedAssetRoot, "vendor-skills", subName);
    const subSkillPath = join2(subDir, "SKILL.md");
    if (existsSync(subSkillPath)) {
      specs.push({
        name: subName,
        skillFilePath: subSkillPath,
        resourceBaseDir: subDir,
        invocation: { modelInvocable: true, userInvocable: false },
        contentPrefix: contentPrefixForSubSkill(subName)
      });
    }
  }
  return specs;
}
function registerPptxCraftSkill(ctx, assetRoot) {
  const resolvedAssetRoot = resolve(assetRoot ?? resolveDefaultAssetRoot());
  const loadParsed = async (spec, signal) => {
    signal?.throwIfAborted();
    const raw = await readFile(spec.skillFilePath, "utf8");
    signal?.throwIfAborted();
    const parsed = parseSkillMarkdown(raw, spec.skillFilePath);
    return {
      description: parsed.description,
      content: spec.contentPrefix ? `${spec.contentPrefix}${parsed.content}` : parsed.content
    };
  };
  const provider = {
    name: SKILL_NAME,
    async list(options) {
      const specs = buildEntrySpecs(resolvedAssetRoot);
      const candidates = [];
      for (const spec of specs) {
        const parsed = await loadParsed(spec, options?.signal);
        candidates.push({
          name: spec.name,
          description: parsed.description,
          source: "bundled",
          provider: SKILL_NAME,
          rank: BUNDLED_SKILL_RANK,
          invocation: spec.invocation,
          resourceBase: { kind: "directory", path: spec.resourceBaseDir },
          path: spec.skillFilePath,
          locator: spec.skillFilePath
        });
      }
      return candidates;
    },
    async get(candidate, options) {
      const spec = buildEntrySpecs(resolvedAssetRoot).find((entry) => entry.name === candidate.name);
      if (!spec) {
        return void 0;
      }
      const parsed = await loadParsed(spec, options?.signal);
      return {
        name: spec.name,
        description: parsed.description,
        source: "bundled",
        provider: SKILL_NAME,
        invocation: spec.invocation,
        resourceBase: { kind: "directory", path: spec.resourceBaseDir },
        path: spec.skillFilePath,
        content: parsed.content
      };
    }
  };
  ctx.skills.registerProvider(() => provider);
}

// src/index.ts
var name = "pptx-craft";
var inject = ["skills", "tools", "fs"];
function apply(ctx, config) {
  registerPptxCraftSkill(ctx);
  registerGenerateImageTool(ctx, config);
}
export {
  Config,
  apply,
  inject,
  name
};
