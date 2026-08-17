export const HIGGSFIELD_DEFAULT_BASE_URL = 'https://platform.higgsfield.ai';
export const HIGGSFIELD_DEFAULT_SOUL_ENDPOINT = '/higgsfield-ai/soul/standard';
export const HIGGSFIELD_REQUEST_TIMEOUT_MS = 30_000;
export const HIGGSFIELD_DEFAULT_POLL_INTERVAL_MS = 2_000;
export const HIGGSFIELD_DEFAULT_POLL_TIMEOUT_MS = 120_000;

export type HiggsfieldResolution = '2K' | '4K';
export type HiggsfieldAspectRatio = '1:1' | '4:5' | '9:16';
export type HiggsfieldRequestStatus =
  | 'queued'
  | 'in_progress'
  | 'nsfw'
  | 'failed'
  | 'completed'
  | 'canceled';

export type SoulSubmitResponse = {
  status: string;
  request_id: string;
  status_url: string;
  cancel_url: string;
};

export type SoulStatusResponse = {
  status: HiggsfieldRequestStatus;
  request_id: string;
  status_url?: string;
  cancel_url?: string;
  error?: string | null;
  images?: Array<{ url: string }>;
};

const BLOCKED_DOWNLOAD_HOSTNAMES = new Set(['localhost', '127.0.0.1', '0.0.0.0', '[::1]']);

export function buildSoulGenerationPayload(input: {
  prompt: string;
  aspectRatio: HiggsfieldAspectRatio;
  numImages: number;
  resolution: HiggsfieldResolution;
}): Record<string, unknown> {
  return {
    prompt: input.prompt,
    num_images: Math.min(Math.max(input.numImages, 1), 4),
    resolution: input.resolution,
    aspect_ratio: input.aspectRatio,
  };
}

export function parseSoulSubmitResponse(body: unknown): SoulSubmitResponse {
  if (!body || typeof body !== 'object') {
    throw new Error('Higgsfield submit response is not an object');
  }

  const record = body as Record<string, unknown>;

  if (typeof record.request_id !== 'string' || record.request_id.length === 0) {
    throw new Error('Higgsfield submit response missing request_id');
  }

  if (typeof record.status_url !== 'string' || record.status_url.length === 0) {
    throw new Error('Higgsfield submit response missing status_url');
  }

  return {
    status: typeof record.status === 'string' ? record.status : 'queued',
    request_id: record.request_id,
    status_url: record.status_url,
    cancel_url:
      typeof record.cancel_url === 'string' ? record.cancel_url : record.status_url,
  };
}

export function parseSoulStatusResponse(body: unknown): SoulStatusResponse {
  if (!body || typeof body !== 'object') {
    throw new Error('Higgsfield status response is not an object');
  }

  const record = body as Record<string, unknown>;

  if (typeof record.status !== 'string') {
    throw new Error('Higgsfield status response missing status');
  }

  const images = Array.isArray(record.images)
    ? record.images
        .filter(
          (item): item is { url: string } =>
            !!item &&
            typeof item === 'object' &&
            typeof (item as { url?: unknown }).url === 'string',
        )
        .map((item) => ({ url: item.url }))
    : undefined;

  return {
    status: record.status as HiggsfieldRequestStatus,
    request_id:
      typeof record.request_id === 'string' ? record.request_id : '',
    status_url:
      typeof record.status_url === 'string' ? record.status_url : undefined,
    cancel_url:
      typeof record.cancel_url === 'string' ? record.cancel_url : undefined,
    error: typeof record.error === 'string' ? record.error : null,
    images,
  };
}

export function isAllowedHiggsfieldDownloadUrl(url: string): boolean {
  try {
    const parsed = new URL(url);

    if (parsed.protocol !== 'https:') {
      return false;
    }

    const hostname = parsed.hostname.toLowerCase();

    if (BLOCKED_DOWNLOAD_HOSTNAMES.has(hostname) || hostname.endsWith('.local')) {
      return false;
    }

    if (
      /^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(hostname)
    ) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

export function serializeForLog(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
