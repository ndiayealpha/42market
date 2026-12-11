import { HttpException, HttpStatus } from "@nestjs/common";

export interface FieldErrorLike {
  field: string;
  message: string;
}

/** Thrown from any service, rendered by AppExceptionFilter into `{success:false, message, code, fieldErrors?}`. */
export class AppError extends HttpException {
  constructor(status: HttpStatus, code: string, message: string, fieldErrors?: FieldErrorLike[]) {
    super({ code, message, fieldErrors }, status);
  }

  static badRequest(code: string, message: string, fieldErrors?: FieldErrorLike[]): AppError {
    return new AppError(HttpStatus.BAD_REQUEST, code, message, fieldErrors);
  }

  static unauthorized(code: string, message: string): AppError {
    return new AppError(HttpStatus.UNAUTHORIZED, code, message);
  }

  static forbidden(code: string, message: string): AppError {
    return new AppError(HttpStatus.FORBIDDEN, code, message);
  }

  static conflict(code: string, message: string, fieldErrors?: FieldErrorLike[]): AppError {
    return new AppError(HttpStatus.CONFLICT, code, message, fieldErrors);
  }

  static notFound(code: string, message: string): AppError {
    return new AppError(HttpStatus.NOT_FOUND, code, message);
  }
}
