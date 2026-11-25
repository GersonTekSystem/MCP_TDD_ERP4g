import { ServiceError } from '../errors.js';

export interface FetchBytesOptions {
  maxBytes: number;
  timeoutMs: number;
}

export async function fetchBytes(url: URL, options: FetchBytesOptions): Promise<Uint8Array> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);
  timer.unref();

  try {
    const response = await fetch(url, {
      redirect: 'manual',
      signal: controller.signal,
      headers: { accept: 'application/octet-stream' },
    });

    if (response.status >= 300 && response.status < 400) {
      throw new ServiceError('UPSTREAM_REDIRECT', 'A origem respondeu com redirecionamento', false);
    }
    if (response.status !== 200) {
      const retryable = response.status === 429 || response.status >= 500;
      throw new ServiceError('UPSTREAM_HTTP_ERROR', 'A origem respondeu com erro HTTP', retryable);
    }

    const declaredLength = response.headers.get('content-length');
    if (declaredLength !== null && Number(declaredLength) > options.maxBytes) {
      await response.body?.cancel();
      throw new ServiceError('UPSTREAM_TOO_LARGE', 'O conteúdo excede o limite permitido', false);
    }
    if (response.body === null) return new Uint8Array();

    const chunks: Uint8Array[] = [];
    let length = 0;
    const reader = response.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > options.maxBytes) {
          await reader.cancel();
          throw new ServiceError(
            'UPSTREAM_TOO_LARGE',
            'O conteúdo excede o limite permitido',
            false,
          );
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    const result = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) {
      result.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return result;
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    if (controller.signal.aborted) {
      throw new ServiceError('UPSTREAM_TIMEOUT', 'A origem excedeu o tempo limite', true);
    }
    throw new ServiceError('UPSTREAM_UNAVAILABLE', 'Não foi possível acessar a origem', true);
  } finally {
    clearTimeout(timer);
  }
}
