import {
  Injectable,
  NestMiddleware,
  UnauthorizedException,
} from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { AuthService, SESSION_COOKIE_NAME } from '../auth/auth.service';

@Injectable()
export class SessionMiddleware implements NestMiddleware {
  constructor(private authService: AuthService) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const path = (req.path || req.url || '').split('?')[0];
    const isAuthRoute =
      (req.method === 'POST' &&
        (path.endsWith('/auth/login') ||
          path.endsWith('/auth/logout') ||
          path.endsWith('/auth/heartbeat') ||
          path.endsWith('/auth/logout-others')))
      || (req.method === 'GET' &&
        (path.endsWith('/auth/me') || path.endsWith('/auth/sessions')));
    if (isAuthRoute) {
      const headerSessionId = req.headers['session-id'] as string | undefined;
      const cookieSessionId = req.cookies?.[SESSION_COOKIE_NAME] as
        | string
        | undefined;
      const sessionId = headerSessionId || cookieSessionId;
      const headerUserId = req.headers['user-id'] as string | undefined;

      if (sessionId && !headerUserId) {
        const userId = await this.authService.getUserIdFromSession(sessionId);
        if (userId) {
          req.headers['user-id'] = userId;
          req.headers['session-id'] = sessionId;
        }
      }

      return next();
    }

    let userId = req.headers['user-id'] as string | undefined;
    const headerSessionId = req.headers['session-id'] as string | undefined;
    const cookieSessionId = req.cookies?.[SESSION_COOKIE_NAME] as
      | string
      | undefined;
    const sessionId = headerSessionId || cookieSessionId;

    if (!userId && sessionId) {
      const userIdFromSession = await this.authService.getUserIdFromSession(
        sessionId,
      );
      if (userIdFromSession) {
        userId = userIdFromSession;
        req.headers['user-id'] = userIdFromSession;
        req.headers['session-id'] = sessionId;
      }
    }

    if (!userId) {
      return next();
    }

    if (!sessionId) {
      throw new UnauthorizedException({
        message: 'Session expired. Please log in again.',
        code: 'SESSION_REQUIRED',
      });
    }

    const valid = await this.authService.validateSession(userId, sessionId);
    if (!valid) {
      throw new UnauthorizedException({
        message: 'Session expired. Please log in again.',
        code: 'SESSION_EXPIRED',
      });
    }

    await this.authService.touchSession(sessionId);

    next();
  }
}
