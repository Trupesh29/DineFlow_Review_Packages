import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { ApiErrorEnvelope } from '@dineflow/contracts';

@Catch()
export class GlobalHttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<{ requestId?: string }>();
    const res = ctx.getResponse<{ status: (code: number) => { json: (body: unknown) => void } }>();
    const requestId = req?.requestId;

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'An unexpected error occurred.';
    let details: Record<string, unknown> | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'object' && body !== null && 'error' in body) {
        const inner = (body as { error: { code?: string; message?: string; details?: Record<string, unknown> } }).error;
        code = inner?.code ?? `HTTP_${status}`;
        message = inner?.message ?? exception.message;
        details = inner?.details;
      } else if (typeof body === 'object' && body !== null && 'message' in body) {
        code = `HTTP_${status}`;
        const rawMsg = (body as { message: string | string[] }).message;
        message = Array.isArray(rawMsg) ? rawMsg.join('; ') : rawMsg;
      } else {
        code = `HTTP_${status}`;
        message = exception.message;
      }
    }

    const envelope: ApiErrorEnvelope = {
      error: {
        code,
        message,
        ...(requestId ? { requestId } : {}),
        ...(details ? { details } : {}),
      },
    };

    res.status(status).json(envelope);
  }
}
