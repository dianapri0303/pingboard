export interface CheckResult {
  isUp: boolean;
  statusCode: number | null;
  responseTimeMs: number;
  error: string | null;
}

const TIMEOUT_MS = 10_000;

const describeError = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return 'Unknown error';
  }
  if (error.name === 'TimeoutError') {
    return `No response within ${TIMEOUT_MS / 1000} seconds`;
  }
  const cause = error.cause;
  if (cause instanceof Error && 'code' in cause && typeof cause.code === 'string') {
    return cause.code;
  }
  return error.message;
};

export const checkUrl = async (url: string): Promise<CheckResult> => {
  const startedAt = performance.now();

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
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
      error: describeError(error),
    };
  }
};