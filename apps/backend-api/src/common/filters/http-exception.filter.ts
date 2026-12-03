import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

function mapKnownNonHttpError(
  exception: unknown,
): { status: number; message: string; errorCode: string } | null {
  if (
    typeof exception === 'object' &&
    exception !== null &&
    'name' in exception &&
    (exception as { name: unknown }).name === 'MulterError' &&
    'code' in exception
  ) {
    const multerCode = String((exception as { code: unknown }).code);
    if (multerCode === 'LIMIT_FILE_SIZE') {
      return {
        status: HttpStatus.PAYLOAD_TOO_LARGE,
        message: 'Uploaded file exceeds the maximum allowed size limit',
        errorCode: 'UPLOAD_FILE_TOO_LARGE',
      };
    }
    return {
      status: HttpStatus.BAD_REQUEST,
      message: `Invalid file upload (${multerCode})`,
      errorCode: 'UPLOAD_VALIDATION_ERROR',
    };
  }

  if (
    typeof exception === 'object' &&
    exception !== null &&
    'code' in exception &&
    typeof (exception as { code: unknown }).code === 'string'
  ) {
    const code = (exception as { code: string }).code;
    if (code === 'P2002') {
      return {
        status: HttpStatus.CONFLICT,
        message: 'A record with this unique value already exists',
        errorCode: 'UNIQUE_CONSTRAINT_CONFLICT',
      };
    }
    if (code === 'P2025') {
      return {
        status: HttpStatus.NOT_FOUND,
        message: 'Requested record was not found',
        errorCode: 'RECORD_NOT_FOUND',
      };
    }
    if (code === 'P2003') {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Invalid relational reference supplied',
        errorCode: 'INVALID_FOREIGN_KEY',
      };
    }
    if (code === 'P2034') {
      return {
        status: HttpStatus.CONFLICT,
        message: 'Concurrent transaction conflict; please retry the request',
        errorCode: 'CONCURRENT_TRANSACTION_CONFLICT',
      };
    }
  }
  return null;
}

@Catch()
export class GlobalHttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalHttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const knownMapped = mapKnownNonHttpError(exception);
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : knownMapped?.status ?? HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse =
      exception instanceof HttpException
        ? exception.getResponse()
        : knownMapped?.message ?? 'Internal server error';

    const message =
      typeof exceptionResponse === 'object' &&
      exceptionResponse !== null &&
      'message' in exceptionResponse
        ? (exceptionResponse as { message: unknown }).message
        : exceptionResponse;

    const errorCode =
      typeof exceptionResponse === 'object' &&
      exceptionResponse !== null &&
      'code' in exceptionResponse &&
      typeof (exceptionResponse as { code: unknown }).code === 'string'
        ? (exceptionResponse as { code: string }).code
        : knownMapped?.errorCode ?? HttpStatus[status] ?? 'HTTP_ERROR';

    if (status >= 500) {
      this.logger.error(
        `Unhandled error on ${request.method} ${request.url}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      errorCode,
      path: request.url,
      requestId: response.getHeader('X-Request-Id') ?? null,
      message,
      timestamp: new Date().toISOString(),
    });
  }
}
