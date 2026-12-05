import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common";
import type { Response } from "express";

/**
 * Applied per-controller (`@UseFilters`), not as a global APP_FILTER —
 * `/health`'s existing `{status, checks}` contract is untouched. Renders
 * every thrown error as the spec's uniform `{success, message, code}` envelope.
 */
@Catch()
export class AppExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger("AppModule");

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const raw = exception instanceof HttpException ? exception.getResponse() : null;

    let code = status === HttpStatus.TOO_MANY_REQUESTS ? "TOO_MANY_REQUESTS" : "INTERNAL_ERROR";
    let message =
      status === HttpStatus.TOO_MANY_REQUESTS
        ? "Trop de tentatives. Réessayez plus tard."
        : "Une erreur interne est survenue.";
    let fieldErrors: Array<{ field: string; message: string }> | undefined;

    // ThrottlerException's body is a bare string ("ThrottlerException: Too
    // Many Requests") — keep the defaults above instead of surfacing it.
    if (typeof raw === "string" && status !== HttpStatus.TOO_MANY_REQUESTS) {
      message = raw;
    } else if (raw && typeof raw === "object") {
      const body = raw as Record<string, unknown>;
      if (typeof body.message === "string") message = body.message;
      if (typeof body.code === "string") code = body.code;
      if (Array.isArray(body.fieldErrors)) fieldErrors = body.fieldErrors as Array<{ field: string; message: string }>;
    }

    // Never log passwords/tokens — every AppError/ZodValidationPipe message
    // above is a fixed, static string, never request input.
    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(exception instanceof Error ? exception.stack : exception);
    }

    response.status(status).json({ success: false, message, code, ...(fieldErrors ? { fieldErrors } : {}) });
  }
}
