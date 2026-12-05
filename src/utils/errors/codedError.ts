/**
 * An error that carries the backend's code (see focusly-workflows
 * app/errors.py). getFriendlyErrorMessage turns the code into a translated
 * message; the message itself is only for the console.
 */
export class CodedError extends Error {
  readonly code?: string;
  readonly status?: number;

  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.name = 'CodedError';
    this.code = code;
    this.status = status;
  }
}

/** A failed fetch() response as an error, with its code when it has one. */
export const httpErrorFrom = async (
  response: Response,
): Promise<CodedError> => {
  let message = '';
  let code: string | undefined;
  try {
    const text = await response.text();
    try {
      const body = JSON.parse(text) as {
        code?: unknown;
        detail?: unknown;
      };
      const detail = body?.detail as { code?: unknown } | string | undefined;
      if (typeof body?.code === 'string') code = body.code;
      else if (detail && typeof detail === 'object') {
        if (typeof detail.code === 'string') code = detail.code;
      }
      if (typeof detail === 'string') message = detail;
    } catch {
      message = text.slice(0, 200);
    }
  } catch {
    // No body to read: the status says enough
  }
  return new CodedError(
    message || `HTTP ${response.status}`,
    code,
    response.status,
  );
};
