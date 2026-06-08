import {
  BadRequestException,
  Controller,
  Get,
  Headers,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { AuditService } from './audit.service';
import { PrismaService } from '../common/prisma.service';
import { requireRole, requireUserId } from '../common/user-role.util';
import { AUDIT_ACTION_FILTER_OPTIONS } from './audit.actions';

function firstQueryString(
  v: string | string[] | undefined,
): string | undefined {
  if (v === undefined) return undefined;
  if (Array.isArray(v)) return v[0];
  return v;
}

function parseOptionalIsoDate(
  label: 'from' | 'to',
  raw: string | undefined,
): Date | undefined {
  if (!raw?.trim()) return undefined;
  const d = new Date(raw.trim());
  if (Number.isNaN(d.getTime())) {
    throw new BadRequestException(`Invalid ${label} date`);
  }
  return d;
}

const listQuerySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  action: z.string().min(1).optional(),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

@Controller('audit-logs')
export class AuditLogsController {
  constructor(
    private readonly auditService: AuditService,
    private readonly prisma: PrismaService,
  ) {}

  /** Action codes and labels for filter UI (same source as stored `action` values). */
  @Get('meta/actions')
  async actionMeta(@Headers('user-id') userId: string | undefined) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN]);
    return { actions: AUDIT_ACTION_FILTER_OPTIONS };
  }

  @Get()
  async list(
    @Query() raw: Record<string, string | string[] | undefined>,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN]);
    const q = listQuerySchema.safeParse({
      from: firstQueryString(raw.from),
      to: firstQueryString(raw.to),
      action: firstQueryString(raw.action),
      cursor: firstQueryString(raw.cursor),
      limit: firstQueryString(raw.limit),
    });
    if (!q.success) throw new BadRequestException(q.error.flatten());
    const { from, to, action, cursor, limit } = q.data;
    return this.auditService.list({
      from: parseOptionalIsoDate('from', from),
      to: parseOptionalIsoDate('to', to),
      action,
      cursor,
      limit,
    });
  }
}
