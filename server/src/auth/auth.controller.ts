import {
  Controller,
  Get,
  Post,
  Body,
  Headers,
  UnauthorizedException,
  Req,
  Res,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { z } from 'zod';
import { AuthService, SESSION_COOKIE_NAME } from './auth.service';
import { UsersService } from '../users/users.service';
import {
  assertLoginNotRateLimited,
  resetLoginRateLimit,
} from './login-rate-limit';
import { AuditService } from '../audit/audit.service';

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

const logoutBodySchema = z
  .object({
    sessionId: z.string().optional(),
  })
  .optional();

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
    private readonly auditService: AuditService,
  ) {}

  @Post('login')
  async login(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    let attemptedUsername: string | undefined;
    try {
      const { username, password } = loginSchema.parse(body);
      attemptedUsername = username;
      const userAgent = (req.headers['user-agent'] as string) || 'unknown';
      const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip;

      assertLoginNotRateLimited(clientIp, username);

      const user = await this.authService.validateUser(username, password);
      resetLoginRateLimit(clientIp, username);
      const sessionId = await this.authService.createSessionForUser(
        user.id,
        userAgent,
      );

      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000,
        path: '/',
      });

      return {
        message: 'Login successful',
        user: this.usersService.toPublic(user),
        sessionId,
      };
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new UnauthorizedException('Invalid input data');
      }
      if (
        error instanceof HttpException &&
        error.getStatus() === HttpStatus.TOO_MANY_REQUESTS
      ) {
        if (attemptedUsername) {
          void this.auditService.logFailedLogin(
            attemptedUsername,
            'rate_limited',
          );
        }
        throw error;
      }
      if (error instanceof UnauthorizedException && attemptedUsername) {
        const resBody = error.getResponse();
        let msg = '';
        if (typeof resBody === 'string') {
          msg = resBody;
        } else if (
          typeof resBody === 'object' &&
          resBody &&
          'message' in resBody
        ) {
          const raw = (resBody as { message: unknown }).message;
          msg = Array.isArray(raw)
            ? raw.map(String).join(' ')
            : String(raw ?? '');
        }
        const disabled = msg.toLowerCase().includes('disabled');
        void this.auditService.logFailedLogin(
          attemptedUsername,
          disabled ? 'disabled' : 'invalid',
        );
      }
      throw error;
    }
  }

  @Post('heartbeat')
  async heartbeat(@Headers('session-id') sessionId: string | undefined) {
    if (!sessionId) {
      throw new UnauthorizedException({
        message: 'Session required. Please log in again.',
        code: 'SESSION_REQUIRED',
      });
    }
    await this.authService.heartbeat(sessionId);
    return { ok: true };
  }

  @Post('logout')
  async logout(
    @Headers('session-id') headerSessionId: string | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() body: unknown,
  ) {
    const parsed = logoutBodySchema.parse(body);
    const cookieSessionId = req.cookies?.[SESSION_COOKIE_NAME] as
      | string
      | undefined;
    const sessionId = headerSessionId || parsed?.sessionId || cookieSessionId;
    await this.authService.logout(sessionId || '');
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    return { ok: true };
  }

  @Get('me')
  async me(
    @Headers('user-id') userId: string | undefined,
    @Headers('session-id') sessionId: string | undefined,
  ) {
    if (!userId || !sessionId) {
      throw new UnauthorizedException({
        message: 'Session required. Please log in again.',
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
    const user = await this.usersService.findOnePublic(userId);
    return { user };
  }

  @Get('sessions')
  async sessions(
    @Headers('user-id') userId: string | undefined,
    @Headers('session-id') sessionId: string | undefined,
  ) {
    if (!userId || !sessionId) {
      throw new UnauthorizedException({
        message: 'Session required. Please log in again.',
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
    const sessions = await this.authService.listSessionsForUser(userId, sessionId);
    return { sessions };
  }

  @Post('logout-others')
  async logoutOthers(
    @Headers('user-id') userId: string | undefined,
    @Headers('session-id') sessionId: string | undefined,
  ) {
    if (!userId || !sessionId) {
      throw new UnauthorizedException({
        message: 'Session required. Please log in again.',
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
    return this.authService.logoutOtherSessions(userId, sessionId);
  }
}
