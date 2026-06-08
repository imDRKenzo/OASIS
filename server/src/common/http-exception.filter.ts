import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let details: unknown = undefined;
    let code: string | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      const resp = exceptionResponse as Record<string, unknown>;
      message =
        typeof exceptionResponse === 'string'
          ? exceptionResponse
          : ((resp?.message as string) ?? message);
      if (typeof resp?.code === 'string') code = resp.code;
    } else if (exception instanceof Error) {
      message = exception.message;
      details = exception.stack;
    }

    console.error('[Global Exception Filter]', request.method, request.url, message);

    const json: Record<string, unknown> = {
      statusCode: status,
      message,
      details: process.env.NODE_ENV === 'development' ? details : undefined,
      timestamp: new Date().toISOString(),
      path: request.url,
    };
    if (code) json.code = code;
    response.status(status).json(json);
  }
}
