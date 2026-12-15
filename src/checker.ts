export interface CheckResult {
  isUp: boolean;
  statusCode: number | null;
  responseTimeMs: number;
  error: string | null;
}

const DEFAULT_TIMEOUT_MS = 10_000;

const describeError = (error: unknown, timeoutMs: number): string => {
  if (!(error instanceof Error)) {
    return 'Unknown error';
  }
  if (error.name === 'TimeoutError') {
    return `No response within ${timeoutMs / 1000} seconds`;
  }
  const cause = error.cause;
  if (cause instanceof Error) {
    if ('code' in cause && typeof cause.code === 'string') {
      return cause.code;
    }
    return cause.message;
  }
  return error.message;
};

export const checkUrl = async (
  url: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<CheckResult> => {
  const startedAt = performance.now();

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'User-Agent': 'PingBoard/0.1 (uptime monitor)' },
    });
    await response.body?.cancel();

    return {
      isUp: response.ok,
      statusCode: response.status,
      responseTimeMs: Math.round(performance.now() - startedAt),
      error: response.ok ? null : `HTTP ${response.status}`,
    };
  } catch (error) {
    return {
      isUp: false,
      statusCode: null,
      responseTimeMs: Math.round(performance.now() - startedAt),
      error: describeError(error, timeoutMs),
    };
  }
};