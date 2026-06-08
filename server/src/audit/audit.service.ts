import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { AUDIT_ACTION, AUDIT_ENTITY } from './audit.actions';

const MAX_SUMMARY_LEN = 2000;
const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 100;

export type AuditAppendInput = {
  actorUserId: string | null;
  actorName: string;
  actorUsername: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
};

function clampSummary(s: string): string {
  const t = s.trim();
  if (t.length <= MAX_SUMMARY_LEN) return t;
  return `${t.slice(0, MAX_SUMMARY_LEN - 1)}…`;
}

function encodeCursor(createdAt: Date, id: string): string {
  return Buffer.from(
    JSON.stringify({ c: createdAt.toISOString(), id }),
    'utf8',
  ).toString('base64url');
}

function decodeCursor(cursor: string): { c: string; id: string } {
  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf8');
    const o = JSON.parse(raw) as { c?: string; id?: string };
    if (!o?.c || !o?.id) throw new Error('bad shape');
    return { c: o.c, id: o.id };
  } catch {
    throw new BadRequestException('Invalid cursor');
  }
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async append(input: AuditAppendInput): Promise<void> {
    const summary = clampSummary(input.summary);
    try {
      await this.prisma.auditLog.create({
        data: {
          actorUserId: input.actorUserId,
          actorName: input.actorName.slice(0, 200),
          actorUsername: input.actorUsername.slice(0, 200),
          action: input.action.slice(0, 120),
          entityType: input.entityType.slice(0, 80),
          entityId: input.entityId,
          summary,
        },
      });
    } catch (err) {
      this.logger.warn(
        { err },
        'Audit log write failed; continuing without blocking the request.',
      );
    }
  }

  async logFromUserId(
    actorUserId: string,
    input: Omit<AuditAppendInput, 'actorUserId' | 'actorName' | 'actorUsername'>,
  ): Promise<void> {
    const u = await this.prisma.user.findUnique({
      where: { id: actorUserId },
      select: { name: true, username: true },
    });
    await this.append({
      actorUserId,
      actorName: u?.name ?? 'Unknown',
      actorUsername: u?.username ?? 'unknown',
      ...input,
    });
  }

  async logFailedLogin(
    attemptedUsername: string,
    kind: 'invalid' | 'disabled' | 'rate_limited',
  ): Promise<void> {
    const safe = attemptedUsername.trim().slice(0, 120) || 'unknown';
    let summary: string;
    if (kind === 'rate_limited') {
      summary = `Too many login attempts for @${safe} (rate limited).`;
    } else if (kind === 'disabled') {
      summary = `Failed login for @${safe} (account disabled).`;
    } else {
      summary = `Failed login for @${safe} (invalid credentials).`;
    }
    await this.append({
      actorUserId: null,
      actorName: '—',
      actorUsername: safe,
      action: AUDIT_ACTION.AUTH_LOGIN_FAILED,
      entityType: AUDIT_ENTITY.AUTH,
      entityId: null,
      summary,
    });
  }

  async list(params: {
    from?: Date;
    to?: Date;
    action?: string;
    cursor?: string;
    limit?: number;
  }): Promise<{
    data: Array<{
      id: string;
      createdAt: string;
      actorUserId: string | null;
      actorName: string;
      actorUsername: string;
      action: string;
      entityType: string;
      entityId: string | null;
      summary: string;
    }>;
    nextCursor: string | null;
  }> {
    const limit = Math.min(
      Math.max(params.limit ?? DEFAULT_PAGE_SIZE, 1),
      MAX_PAGE_SIZE,
    );
    const take = limit + 1;

    const whereParts: Prisma.AuditLogWhereInput[] = [];

    if (params.from) {
      whereParts.push({ createdAt: { gte: params.from } });
    }
    if (params.to) {
      whereParts.push({ createdAt: { lte: params.to } });
    }
    if (params.action?.trim()) {
      whereParts.push({ action: params.action.trim() });
    }
    if (params.cursor) {
      const { c, id } = decodeCursor(params.cursor);
      const cAt = new Date(c);
      whereParts.push({
        OR: [
          { createdAt: { lt: cAt } },
          { AND: [{ createdAt: cAt }, { id: { lt: id } }] },
        ],
      });
    }

    const where: Prisma.AuditLogWhereInput =
      whereParts.length > 0 ? { AND: whereParts } : {};

    const rows = await this.prisma.auditLog.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
    });

    const page = rows.slice(0, limit);
    const hasMore = rows.length > limit;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last ? encodeCursor(last.createdAt, last.id) : null;

    return {
      data: page.map((r) => ({
        id: r.id,
        createdAt: r.createdAt.toISOString(),
        actorUserId: r.actorUserId,
        actorName: r.actorName,
        actorUsername: r.actorUsername,
        action: r.action,
        entityType: r.entityType,
        entityId: r.entityId,
        summary: r.summary,
      })),
      nextCursor,
    };
  }
}
