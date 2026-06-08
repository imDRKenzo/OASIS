import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  DeploymentStatus,
  IssuanceStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { serializeDecimal } from '../common/serialize';
import { AuditService } from '../audit/audit.service';
import { AUDIT_ACTION, AUDIT_ENTITY } from '../audit/audit.actions';
import { syncDeploymentOverdueFromExpectedReturn } from './deployment-overdue-sync';

type DeploymentAuditShape = {
  quantity: number;
  issuanceStatus: string;
  status: string;
  deploymentLocation: string;
  deploymentDate: Date;
  expectedReturnAt: Date | null;
  dateReturned: Date | null;
  dateReceived: Date | null;
  dateIssued: Date;
  accountablePersonId: string;
  itemId: string;
  issuedBy: string | null;
  issuedTo: string;
  remarks: string | null;
  transferFrom: string | null;
  transferTo: string | null;
  accountablePerson?: { name: string } | null;
  item?: { description?: string } | null;
};

function pickDeploymentAuditShape(row: {
  quantity: number;
  issuanceStatus: IssuanceStatus;
  status: DeploymentStatus;
  deploymentLocation: string;
  deploymentDate: Date;
  expectedReturnAt: Date | null;
  dateReturned: Date | null;
  dateReceived: Date | null;
  dateIssued: Date;
  accountablePersonId: string;
  itemId: string;
  issuedBy: string | null;
  issuedTo: string;
  remarks: string | null;
  transferFrom: string | null;
  transferTo: string | null;
  accountablePerson?: { name: string } | null;
  item?: { description?: string } | null;
}): DeploymentAuditShape {
  return {
    quantity: row.quantity,
    issuanceStatus: row.issuanceStatus,
    status: row.status,
    deploymentLocation: row.deploymentLocation,
    deploymentDate: row.deploymentDate,
    expectedReturnAt: row.expectedReturnAt,
    dateReturned: row.dateReturned,
    dateReceived: row.dateReceived,
    dateIssued: row.dateIssued,
    accountablePersonId: row.accountablePersonId,
    itemId: row.itemId,
    issuedBy: row.issuedBy,
    issuedTo: row.issuedTo,
    remarks: row.remarks,
    transferFrom: row.transferFrom,
    transferTo: row.transferTo,
    accountablePerson: row.accountablePerson,
    item: row.item,
  };
}

function ts(d: Date | null | undefined): number | null {
  if (d == null) return null;
  const t = new Date(d).getTime();
  return Number.isNaN(t) ? null : t;
}

function summarizeDeploymentChanges(
  prev: DeploymentAuditShape,
  next: DeploymentAuditShape,
): string | null {
  const parts: string[] = [];
  if (prev.quantity !== next.quantity) {
    parts.push(`quantity ${prev.quantity} → ${next.quantity}`);
  }
  if (prev.issuanceStatus !== next.issuanceStatus) {
    parts.push(`issuance ${prev.issuanceStatus} → ${next.issuanceStatus}`);
  }
  if (prev.status !== next.status) {
    parts.push(`status ${prev.status} → ${next.status}`);
  }
  if (prev.deploymentLocation !== next.deploymentLocation) {
    parts.push('deployment location updated');
  }
  if (ts(prev.deploymentDate) !== ts(next.deploymentDate)) {
    parts.push('deployment date updated');
  }
  if (ts(prev.expectedReturnAt) !== ts(next.expectedReturnAt)) {
    parts.push('expected return date updated');
  }
  if (ts(prev.dateReturned) !== ts(next.dateReturned)) {
    parts.push('return date updated');
  }
  if (ts(prev.dateReceived) !== ts(next.dateReceived)) {
    parts.push('received date updated');
  }
  if (ts(prev.dateIssued) !== ts(next.dateIssued)) {
    parts.push('issue date updated');
  }
  if (prev.accountablePersonId !== next.accountablePersonId) {
    const a = prev.accountablePerson?.name ?? 'previous person';
    const b = next.accountablePerson?.name ?? 'new person';
    parts.push(`accountable person ${a} → ${b}`);
  }
  if (prev.itemId !== next.itemId) {
    const a = prev.item?.description ?? 'previous item';
    const b = next.item?.description ?? 'new item';
    parts.push(`item "${a}" → "${b}"`);
  }
  if (prev.issuedBy !== next.issuedBy) parts.push('issued-by field updated');
  if (prev.issuedTo !== next.issuedTo) parts.push('issued-to field updated');
  if (prev.transferFrom !== next.transferFrom || prev.transferTo !== next.transferTo) {
    parts.push('transfer details updated');
  }
  if (prev.remarks !== next.remarks) parts.push('remarks updated');
  if (parts.length === 0) return null;
  const label = next.item?.description ?? 'item';
  return `Deployment for "${label}": ${parts.join('; ')}.`;
}

@Injectable()
export class DeploymentsService {
  constructor(
    private prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async findAll(query: {
    itemId?: string;
    accountablePersonId?: string;
    issuanceStatus?: IssuanceStatus;
    activeOnly?: boolean;
  }) {
    await syncDeploymentOverdueFromExpectedReturn(this.prisma);

    const where: Prisma.DeploymentWhereInput = {};
    if (query.itemId) where.itemId = query.itemId;
    if (query.accountablePersonId) {
      where.accountablePersonId = query.accountablePersonId;
    }
    if (query.issuanceStatus) {
      where.issuanceStatus = query.issuanceStatus;
    }
    if (query.activeOnly) {
      where.dateReturned = null;
    }

    const rows = await this.prisma.deployment.findMany({
      where,
      orderBy: { deploymentDate: 'desc' },
      include: {
        item: { include: { classification: true } },
        accountablePerson: true,
      },
    });

    return rows.map((d) => ({
      ...d,
      item: d.item ? serializeDecimal(d.item) : d.item,
    }));
  }

  async findOne(id: string) {
    await syncDeploymentOverdueFromExpectedReturn(this.prisma);

    const row = await this.prisma.deployment.findUnique({
      where: { id },
      include: {
        item: { include: { classification: true, photos: true } },
        accountablePerson: true,
      },
    });
    if (!row) throw new NotFoundException('Deployment not found');
    return {
      ...row,
      item: row.item ? serializeDecimal(row.item) : row.item,
    };
  }

  async create(data: Prisma.DeploymentCreateInput) {
    const itemId = (data.item as { connect: { id: string } }).connect.id;
    const qty = (data.quantity as number) ?? 1;

    // Validate available stock
    const item = await this.prisma.item.findUnique({
      where: { id: itemId },
      select: { quantity: true, status: true, discardedAt: true },
    });
    if (!item) throw new NotFoundException('Item not found');
    if (item.discardedAt) {
      throw new BadRequestException('Cannot create a deployment for a discarded item');
    }

    const agg = await this.prisma.deployment.aggregate({
      where: { itemId, dateReturned: null },
      _sum: { quantity: true },
    });
    const available = item.quantity - (agg._sum.quantity ?? 0);
    if (qty > available) {
      throw new BadRequestException(
        `Only ${available} unit(s) available for deployment`,
      );
    }

    const d = await this.prisma.deployment.create({
      data,
      include: {
        item: { include: { classification: true } },
        accountablePerson: true,
      },
    });

    await this.syncItemStatus(itemId);

    return { ...d, item: d.item ? serializeDecimal(d.item) : d.item };
  }

  async update(
    id: string,
    data: Prisma.DeploymentUpdateInput,
    actorUserId: string,
  ) {
    const existing = await this.findOne(id);
    const d = await this.prisma.deployment.update({
      where: { id },
      data,
      include: {
        item: { include: { classification: true } },
        accountablePerson: true,
      },
    });
    await this.syncItemStatus(existing.itemId);
    const prevShape = pickDeploymentAuditShape(existing);
    const nextShape = pickDeploymentAuditShape({
      ...d,
      item: d.item,
      accountablePerson: d.accountablePerson,
    });
    const summary = summarizeDeploymentChanges(prevShape, nextShape);
    if (summary) {
      await this.audit.logFromUserId(actorUserId, {
        action: AUDIT_ACTION.DEPLOYMENT_UPDATED,
        entityType: AUDIT_ENTITY.DEPLOYMENT,
        entityId: id,
        summary,
      });
    }
    await syncDeploymentOverdueFromExpectedReturn(this.prisma);
    const fresh = await this.prisma.deployment.findUnique({
      where: { id },
      include: {
        item: { include: { classification: true } },
        accountablePerson: true,
      },
    });
    if (!fresh) throw new NotFoundException('Deployment not found');
    return {
      ...fresh,
      item: fresh.item ? serializeDecimal(fresh.item) : fresh.item,
    };
  }

  /**
   * Keeps Item.status in sync with real-world availability.
   * - All units deployed (available = 0) → DEPLOYED
   * - Units returned (available > 0) and was DEPLOYED → SERVICEABLE
   * UNSERVICEABLE / ON_HOLD are manually managed; we never auto-override them.
   */
  private async syncItemStatus(itemId: string): Promise<void> {
    const item = await this.prisma.item.findUnique({
      where: { id: itemId },
      select: { quantity: true, status: true },
    });
    if (!item) return;
    if (item.status === 'UNSERVICEABLE' || item.status === 'ON_HOLD') return;

    const agg = await this.prisma.deployment.aggregate({
      where: { itemId, dateReturned: null },
      _sum: { quantity: true },
    });
    const available = item.quantity - (agg._sum.quantity ?? 0);

    if (available <= 0 && item.status === 'SERVICEABLE') {
      await this.prisma.item.update({
        where: { id: itemId },
        data: { status: 'DEPLOYED' },
      });
    } else if (available > 0 && item.status === 'DEPLOYED') {
      await this.prisma.item.update({
        where: { id: itemId },
        data: { status: 'SERVICEABLE' },
      });
    }
  }
}
