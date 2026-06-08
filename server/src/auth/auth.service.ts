import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { User, UserRole } from '@prisma/client';
import { UsersService } from '../users/users.service';
import { PrismaService } from '../common/prisma.service';

export const SESSION_COOKIE_NAME = 'dictis_session';
const SESSION_IDLE_TIMEOUT_DAYS = 30;
const SESSION_IDLE_TIMEOUT_MS = SESSION_IDLE_TIMEOUT_DAYS * 24 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private prisma: PrismaService,
  ) {}

  private isSessionActive(lastHeartbeatAt: Date): boolean {
    const cutoff = new Date(Date.now() - SESSION_IDLE_TIMEOUT_MS);
    return lastHeartbeatAt >= cutoff;
  }

  private async resolveSession(sessionId: string) {
    const session = await this.prisma.userSession.findUnique({
      where: { id: sessionId },
    });

    if (!session) return null;

    if (!this.isSessionActive(session.lastHeartbeatAt)) {
      await this.prisma.userSession
        .delete({ where: { id: sessionId } })
        .catch(() => {});
      return null;
    }

    return session;
  }

  async validateUser(username: string, password: string): Promise<User> {
    const user = await this.usersService.findByUsername(username);
    if (!user) {
      throw new UnauthorizedException('Invalid username or password');
    }
    if (!user.isActive) {
      throw new UnauthorizedException(
        'Account disabled. Please contact the administrator.',
      );
    }
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      throw new UnauthorizedException('Invalid username or password');
    }
    return user;
  }

  async createSessionForUser(
    userId: string,
    userAgent?: string,
  ): Promise<string> {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Invalid account');
    }

    const existingSessions = await this.prisma.userSession.findMany({
      where: { userId },
      orderBy: { lastHeartbeatAt: 'desc' },
    });

    const activeSessions = existingSessions.filter((session) =>
      this.isSessionActive(session.lastHeartbeatAt),
    );
    const staleSessionIds = existingSessions
      .filter((session) => !this.isSessionActive(session.lastHeartbeatAt))
      .map((session) => session.id);

    if (staleSessionIds.length > 0) {
      await this.prisma.userSession
        .deleteMany({ where: { id: { in: staleSessionIds } } })
        .catch(() => {});
    }

    // For ADMIN accounts, replace any existing active sessions instead of
    // blocking the new login. This prevents a permanent lockout when the
    // client session and DB session get out of sync (e.g. after a crash or
    // forced navigation to login).
    if (user.role === UserRole.ADMIN && activeSessions.length > 0) {
      const oldIds = activeSessions.map((s) => s.id);
      await this.prisma.userSession
        .deleteMany({ where: { id: { in: oldIds } } })
        .catch(() => {});
    }

    const session = await this.prisma.userSession.create({
      data: {
        userId,
        userAgent: userAgent || null,
      },
    });

    return session.id;
  }

  async heartbeat(sessionId: string): Promise<void> {
    const session = await this.resolveSession(sessionId);

    if (!session) {
      throw new UnauthorizedException({
        message: 'Session expired. Please log in again.',
        code: 'SESSION_EXPIRED',
      });
    }

    await this.prisma.userSession.update({
      where: { id: sessionId },
      data: { lastHeartbeatAt: new Date() },
    });
  }

  async validateSession(userId: string, sessionId: string): Promise<boolean> {
    if (!userId || !sessionId) return false;

    const session = await this.resolveSession(sessionId);
    if (!session) return false;
    return session.userId === userId;
  }

  async getUserIdFromSession(sessionId: string): Promise<string | null> {
    if (!sessionId) return null;
    const session = await this.resolveSession(sessionId);
    if (!session) return null;
    return session.userId;
  }

  async touchSession(sessionId: string): Promise<void> {
    if (!sessionId) return;
    await this.prisma.userSession.update({
      where: { id: sessionId },
      data: { lastHeartbeatAt: new Date() },
    });
  }

  async listSessionsForUser(userId: string, currentSessionId: string) {
    const sessions = await this.prisma.userSession.findMany({
      where: { userId },
      orderBy: { lastHeartbeatAt: 'desc' },
    });

    const cutoff = new Date(Date.now() - SESSION_IDLE_TIMEOUT_MS);

    return sessions
      .filter((session) => session.lastHeartbeatAt >= cutoff)
      .map((session) => ({
        id: session.id,
        userAgent: session.userAgent,
        createdAt: session.createdAt,
        lastHeartbeatAt: session.lastHeartbeatAt,
        isCurrent: session.id === currentSessionId,
      }));
  }

  async logoutOtherSessions(userId: string, currentSessionId: string) {
    const result = await this.prisma.userSession.deleteMany({
      where: {
        userId,
        id: { not: currentSessionId },
      },
    });

    return { removed: result.count };
  }

  async logout(sessionId: string): Promise<void> {
    if (!sessionId) return;
    await this.prisma.userSession
      .deleteMany({ where: { id: sessionId } })
      .catch(() => {});
  }
}
