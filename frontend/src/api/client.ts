import { config } from '../config';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.status = status;
  }
}

interface Options {
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
}

/** The only place the app calls fetch. `isValid` rejects responses of the wrong shape. */
export async function request<T>(path: string, isValid: (data: unknown) => boolean, options: Options = {}): Promise<T> {
  const timeout = AbortSignal.timeout(options.timeoutMs ?? 12_000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;

  let response: Response;
  let data: unknown;
  try {
    response = await fetch(`${config.apiBaseUrl}${path}`, {
      method: options.body === undefined ? 'GET' : 'POST',
      headers: options.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal,
    });
    data = await response.json().catch(() => undefined);
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError(
      timeout.aborted
        ? 'Server terlalu lama menjawab. Coba lagi.'
        : 'Tidak bisa terhubung ke CareRoute. Periksa koneksi lalu coba lagi.',
    );
  }

  if (!response.ok) {
    const detail = (data as { detail?: unknown } | undefined)?.detail;
    const message = typeof detail === 'string' ? detail : 'Layanan sedang tidak tersedia. Coba lagi sebentar lagi.';
    throw new ApiError(message, response.status);
  }
  if (data === undefined || !isValid(data)) {
    throw new ApiError('Server mengirim jawaban yang tidak terduga. Coba lagi sebentar lagi.', response.status);
  }
  return data as T;
}

export const hasKeys =
  (...keys: string[]) =>
  (data: unknown) =>
    typeof data === 'object' && data !== null && keys.every((key) => key in data);
