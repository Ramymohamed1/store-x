export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code = 'error',
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export const notFound = (message = 'Not found') => new HttpError(404, message, 'not_found');
export const badRequest = (message = 'Bad request', code = 'bad_request') => new HttpError(400, message, code);
export const forbidden = (message = 'Forbidden') => new HttpError(403, message, 'forbidden');
