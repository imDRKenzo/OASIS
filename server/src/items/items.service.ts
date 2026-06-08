import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ItemStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { serializeDecimal } from '../common/serialize';
import { AuditService } from '../audit/audit.service';
import { AUDIT_ACTION, AUDIT_ENTITY } from '../audit/audit.actions';
import {
  SUPPLIES_CLASSIFICATION_NAME,
  isSuppliesClassificationName,
} from './supplies.constants';
import { syncDeploymentOverdueFromExpectedReturn } from '../deployments/deployment-overdue-sync';

function serializeItem<T extends { unitValue?: unknown }>(row: T) {
  return serializeDecimal(row);
}

@Injectable()
export class ItemsService {
  constructor(
    private prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async withAvailableQuantity<
    T extends { id: string; quantity: number }
  >(rows: T[]): Promise<Array<T & { availableQuantity: number }>> {
    if (!rows.length) return [];

    const itemIds = rows.map((r) => r.id);
    const activeDeployments = await this.prisma.deployment.groupBy({
      by: ['itemId'],
      where: { itemId: { in: itemIds }, dateReturned: null },
      _sum: { quantity: true },
    });

    const activeQtyByItem = new Map(
      activeDeployments.map((d) => [d.itemId, d._sum.quantity ?? 0]),
    );

    return rows.map((row) => {
      const activeQty = activeQtyByItem.get(row.id) ?? 0;
      return {
        ...row,
        availableQuantity: Math.max(0, row.quantity - activeQty),
      };
    });
  }

  async findAllPaginated(query: {
    search?: string;
    classificationId?: string;
    needsAttention?: boolean;
    excludeSupplies?: boolean;
    suppliesOnly?: boolean;
    discardedOnly?: boolean;
    status?: ItemStatus;
    page: number;
    limit: number;
    sortBy:
      | 'id'
      | 'createdAt'
      | 'updatedAt'
      | 'description'
      | 'quantity'
      | 'classification'
      | 'dateIssued'
      | 'deliveryDate'
      | 'unitValue';
    sortOrder: 'asc' | 'desc';
  }) {
    const {
      search,
      classificationId,
      needsAttention,
      excludeSupplies,
      suppliesOnly,
      discardedOnly,
      status,
      page,
      limit,
      sortBy,
      sortOrder,
    } = query;
    const skip = (page - 1) * limit;

    const suppliesClassWhere: Prisma.ClassificationWhereInput = {
      name: { equals: SUPPLIES_CLASSIFICATION_NAME, mode: 'insensitive' },
    };

    /** `excludeSupplies` + `classificationId` = Supplies would contradict (empty set). */
    let excludeSuppliesEffective = Boolean(excludeSupplies);
    if (excludeSupplies && classificationId && !suppliesOnly) {
      const cls = await this.prisma.classification.findUnique({
        where: { id: classificationId },
        select: { name: true },
      });
      if (cls && isSuppliesClassificationName(cls.name)) {
        excludeSuppliesEffective = false;
      }
    }

    const where: Prisma.ItemWhereInput = {};
    if (discardedOnly) {
      where.discardedAt = { not: null };
    } else {
      where.discardedAt = null;
    }
    if (classificationId && !suppliesOnly) {
      where.classificationId = classificationId;
    }
    if (needsAttention) {
      where.status = { in: [ItemStatus.UNSERVICEABLE, ItemStatus.ON_HOLD] };
    } else if (status) {
      where.status = status;
    }

    const searchOr: Prisma.ItemWhereInput[] | undefined = search?.trim()
      ? (() => {
          const s = search.trim();
          return [
            { description: { contains: s, mode: 'insensitive' } },
            { article: { contains: s, mode: 'insensitive' } },
            { serialNumber: { contains: s, mode: 'insensitive' } },
            { propertyNumber: { contains: s, mode: 'insensitive' } },
          ];
        })()
      : undefined;

    if (suppliesOnly) {
      const suppliesRow = await this.prisma.classification.findFirst({
        where: suppliesClassWhere,
        select: { id: true },
      });
      const suppliesBranch: Prisma.ItemWhereInput = suppliesRow
        ? { classificationId: suppliesRow.id }
        : { id: { in: [] } };
      if (searchOr?.length) {
        where.AND = [suppliesBranch, { OR: searchOr }];
      } else {
        Object.assign(where, suppliesBranch);
      }
    } else if (excludeSuppliesEffective) {
      const excludeBranch: Prisma.ItemWhereInput = {
        NOT: { classification: suppliesClassWhere },
      };
      if (searchOr?.length) {
        where.AND = [excludeBranch, { OR: searchOr }];
      } else {
        Object.assign(where, excludeBranch);
      }
    } else if (searchOr?.length) {
      where.OR = searchOr;
    }

    const [total, rows] = await Promise.all([
      this.prisma.item.count({ where }),
      this.prisma.item.findMany({
        where,
        skip,
        take: limit,
        orderBy:
          sortBy === 'classification'
            ? { classification: { name: sortOrder } }
            : { [sortBy]: sortOrder },
        include: { classification: true },
      }),
    ]);

    const rowsWithAvailability = await this.withAvailableQuantity(rows);

    return {
      data: rowsWithAvailability.map((r) => ({
        ...serializeItem(r),
        classification: r.classification,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  async findOne(id: string) {
    const row = await this.prisma.item.findUnique({
      where: { id },
      include: {
        classification: true,
        photos: true,
        accountablePerson: true,
        accountabilityHistory: {
          include: {
            accountablePerson: true,
            assignedBy: true,
          },
          orderBy: { assignedAt: 'desc' },
        },
      },
    });
    if (!row) throw new NotFoundException('Item not found');
    const [rowWithAvailability] = await this.withAvailableQuantity([row]);
    return {
      ...serializeItem(rowWithAvailability),
      classification: row.classification,
      photos: row.photos,
      accountablePerson: row.accountablePerson,
      accountabilityHistory: row.accountabilityHistory,
    };
  }

  create(data: Prisma.ItemCreateInput, actorUserId: string) {
    return this.prisma.item
      .create({
        data,
        include: { classification: true, accountablePerson: true },
      })
      .then(async (r) => {
        const [withAvailability] = await this.withAvailableQuantity([r]);
        const out = {
          ...serializeItem(withAvailability),
          classification: r.classification,
          accountablePerson: r.accountablePerson,
        };
        await this.audit.logFromUserId(actorUserId, {
          action: AUDIT_ACTION.ITEM_CREATED,
          entityType: AUDIT_ENTITY.ITEM,
          entityId: r.id,
          summary: `Added inventory item "${r.description}" (${r.quantity} ${r.unitOfMeasure}).`,
        });
        return out;
      });
  }

  async update(id: string, data: Prisma.ItemUpdateInput, actorUserId: string) {
    await this.findOne(id);
    const discardedMeta = await this.prisma.item.findUnique({
      where: { id },
      select: { discardedAt: true },
    });
    if (discardedMeta?.discardedAt) {
      throw new BadRequestException(
        'Cannot update a discarded item. Restore it from Discarded inventory first.',
      );
    }

    const before = await this.prisma.item.findUnique({
      where: { id },
      select: {
        description: true,
        status: true,
        quantity: true,
        location: true,
        article: true,
        unitOfMeasure: true,
        unitValue: true,
        dateIssued: true,
        deliveryDate: true,
        classificationId: true,
      },
    });
    if (!before) throw new NotFoundException('Item not found');

    const nextQuantity =
      data.quantity !== undefined
        ? typeof data.quantity === 'number'
          ? data.quantity
          : data.quantity &&
              typeof data.quantity === 'object' &&
              'set' in data.quantity
            ? (data.quantity as { set: number }).set
            : undefined
        : undefined;

    if (nextQuantity !== undefined) {
      if (nextQuantity < 0) {
        throw new BadRequestException('Quantity cannot be negative');
      }
      const agg = await this.prisma.deployment.aggregate({
        where: { itemId: id, dateReturned: null },
        _sum: { quantity: true },
      });
      const deployed = agg._sum.quantity ?? 0;
      if (nextQuantity < deployed) {
        throw new BadRequestException(
          `Quantity cannot be less than ${deployed} (units in active deployments)`,
        );
      }
    }

    const requestedStatus =
      typeof data.status === 'string'
        ? data.status
        : data.status &&
            typeof data.status === 'object' &&
            'set' in data.status
          ? data.status.set
          : undefined;

    if (requestedStatus === ItemStatus.ON_HOLD || requestedStatus === ItemStatus.SERVICEABLE) {
      const current = await this.prisma.item.findUnique({
        where: { id },
        select: { quantity: true },
      });
      if (!current) throw new NotFoundException('Item not found');

      const agg = await this.prisma.deployment.aggregate({
        where: { itemId: id, dateReturned: null },
        _sum: { quantity: true },
      });
      const available = current.quantity - (agg._sum.quantity ?? 0);

      if (requestedStatus === ItemStatus.ON_HOLD && available <= 0) {
        throw new BadRequestException(
          'Cannot mark item as On Hold while all units are currently deployed',
        );
      }

      // If no units are available, item cannot remain Serviceable.
      if (requestedStatus === ItemStatus.SERVICEABLE && available <= 0) {
        data.status = ItemStatus.DEPLOYED;
      }
    }

    const row = await this.prisma.item.update({
      where: { id },
      data,
      include: { classification: true, accountablePerson: true },
    });
    const [rowWithAvailability] = await this.withAvailableQuantity([row]);

    const parts: string[] = [];
    if (before.description !== row.description) parts.push('description');
    if (before.status !== row.status) {
      parts.push(`status ${before.status} → ${row.status}`);
    }
    if (before.quantity !== row.quantity) {
      parts.push(`quantity ${before.quantity} → ${row.quantity}`);
    }
    if (before.location !== row.location) parts.push('location');
    if (before.article !== row.article) parts.push('article');
    if (before.unitOfMeasure !== row.unitOfMeasure) {
      parts.push('unit of measure');
    }
    if (String(before.unitValue ?? '') !== String(row.unitValue ?? '')) {
      parts.push('unit value');
    }
    if (before.dateIssued.getTime() !== row.dateIssued.getTime()) {
      parts.push('date issued');
    }
    if (before.deliveryDate.getTime() !== row.deliveryDate.getTime()) {
      parts.push('delivery date');
    }
    if (before.classificationId !== row.classificationId) {
      parts.push('classification');
    }

    if (parts.length > 0) {
      await this.audit.logFromUserId(actorUserId, {
        action: AUDIT_ACTION.ITEM_UPDATED,
        entityType: AUDIT_ENTITY.ITEM,
        entityId: id,
        summary: `Updated item "${row.description}": ${parts.join('; ')}.`,
      });
    }

    return {
      ...serializeItem(rowWithAvailability),
      classification: row.classification,
      accountablePerson: row.accountablePerson,
    };
  }

  async transferAccountability(
    id: string,
    payload: {
      accountablePersonId: string;
      assignedById: string;
      note: string | null;
    },
  ) {
    const current = await this.prisma.item.findUnique({
      where: { id },
      select: { id: true, accountablePersonId: true, discardedAt: true },
    });
    if (!current) throw new NotFoundException('Item not found');
    if (current.discardedAt) {
      throw new BadRequestException('Cannot transfer accountability on a discarded item');
    }
    if (current.accountablePersonId === payload.accountablePersonId) {
      throw new BadRequestException('Accountable person is already assigned');
    }

    const [fromPerson, toPerson] = await Promise.all([
      this.prisma.accountablePerson.findUnique({
        where: { id: current.accountablePersonId },
        select: { name: true },
      }),
      this.prisma.accountablePerson.findUnique({
        where: { id: payload.accountablePersonId },
        select: { name: true },
      }),
    ]);

    const [updated] = await this.prisma.$transaction([
      this.prisma.item.update({
        where: { id },
        data: { accountablePerson: { connect: { id: payload.accountablePersonId } } },
        include: { classification: true, accountablePerson: true },
      }),
      this.prisma.itemAccountabilityHistory.create({
        data: {
          item: { connect: { id } },
          accountablePerson: { connect: { id: payload.accountablePersonId } },
          assignedBy: { connect: { id: payload.assignedById } },
          note: payload.note,
        },
      }),
    ]);

    const [withAvailability] = await this.withAvailableQuantity([updated]);
    const note = payload.note?.trim();
    const noteFrag =
      note && note.length > 0 ? ` Note: ${note.slice(0, 200)}` : '';
    await this.audit.logFromUserId(payload.assignedById, {
      action: AUDIT_ACTION.ITEM_ACCOUNTABILITY_TRANSFERRED,
      entityType: AUDIT_ENTITY.ITEM,
      entityId: id,
      summary: `Transferred custody of "${updated.description}" from ${fromPerson?.name ?? 'previous person'} to ${toPerson?.name ?? 'new person'}.${noteFrag}`,
    });
    return {
      ...serializeItem(withAvailability),
      classification: updated.classification,
      accountablePerson: updated.accountablePerson,
    };
  }

  async discard(id: string, userId: string) {
    const row = await this.prisma.item.findUnique({
      where: { id },
      select: { discardedAt: true, description: true },
    });
    if (!row) throw new NotFoundException('Item not found');
    if (row.discardedAt) {
      throw new BadRequestException('Item is already discarded');
    }
    const activeDeployments = await this.prisma.deployment.count({
      where: { itemId: id, dateReturned: null },
    });
    if (activeDeployments > 0) {
      throw new BadRequestException(
        'Cannot discard while the item has active deployments. Return or close those deployments first.',
      );
    }
    await this.prisma.item.update({
      where: { id },
      data: {
        discardedAt: new Date(),
        discardedBy: { connect: { id: userId } },
      },
    });
    await this.audit.logFromUserId(userId, {
      action: AUDIT_ACTION.ITEM_DISCARDED,
      entityType: AUDIT_ENTITY.ITEM,
      entityId: id,
      summary: `Discarded inventory item "${row.description}" to the discarded list.`,
    });
  }

  async restore(id: string, actorUserId: string) {
    const row = await this.prisma.item.findUnique({
      where: { id },
      select: { discardedAt: true, description: true },
    });
    if (!row) throw new NotFoundException('Item not found');
    if (!row.discardedAt) {
      throw new BadRequestException('Item is not discarded');
    }
    await this.prisma.item.update({
      where: { id },
      data: {
        discardedAt: null,
        discardedById: null,
      },
    });
    await this.audit.logFromUserId(actorUserId, {
      action: AUDIT_ACTION.ITEM_RESTORED,
      entityType: AUDIT_ENTITY.ITEM,
      entityId: id,
      summary: `Restored inventory item "${row.description}" to active inventory.`,
    });
  }

  async dashboardStats() {
    await syncDeploymentOverdueFromExpectedReturn(this.prisma);

    const items = await this.prisma.item.findMany({
      where: { discardedAt: null },
      select: { quantity: true, status: true, classificationId: true },
    });
    const classifications = await this.prisma.classification.findMany();

    let totalQty = 0;
    let serviceable = 0;
    let deployed = 0;
    let unserviceableOnHold = 0;

    for (const i of items) {
      totalQty += i.quantity;
      if (i.status === 'SERVICEABLE') serviceable += i.quantity;
      else if (i.status === 'DEPLOYED') deployed += i.quantity;
      else if (i.status === 'UNSERVICEABLE' || i.status === 'ON_HOLD') {
        unserviceableOnHold += i.quantity;
      }
    }

    const classificationCounts = classifications.map((classification) => ({
      name: classification.name,
      count: items
        .filter((i) => i.classificationId === classification.id)
        .reduce((s, i) => s + i.quantity, 0),
    }));

    const deployments = await this.prisma.deployment.findMany({
      include: {
        item: { include: { classification: true } },
        accountablePerson: true,
      },
      orderBy: { deploymentDate: 'desc' },
    });

    const activeBorrowOrTransfer = deployments.filter(
      (d) =>
        (d.issuanceStatus === 'BORROWED' ||
          d.issuanceStatus === 'TRANSFERRED') &&
        d.dateReturned === null,
    );
    const activeBorrowedCount = activeBorrowOrTransfer.length;

    const borrowedPreview = activeBorrowOrTransfer
      .sort(
        (a, b) => b.dateIssued.getTime() - a.dateIssued.getTime(),
      )
      .slice(0, 5)
      .map((d) => ({
        ...d,
        item: d.item ? serializeItem(d.item) : d.item,
      }));

    const recentDeployments = deployments
      .slice(0, 5)
      .map((d) => ({
        ...d,
        item: d.item ? serializeItem(d.item) : d.item,
      }));

    return {
      summary: {
        totalItems: totalQty,
        serviceable,
        deployed,
        unserviceableOnHold,
        activeBorrowedCount,
      },
      classificationCounts,
      borrowedPreview,
      recentDeployments,
    };
  }
}
