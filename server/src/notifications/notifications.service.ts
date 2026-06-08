import { Injectable, NotFoundException } from '@nestjs/common';
import {
  NotificationType,
  Prisma,
  IssuanceStatus,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../common/prisma.service';
import {
  SUPPLIES_CLASSIFICATION_NAME,
  SUPPLIES_LOW_STOCK_THRESHOLD,
} from '../items/supplies.constants';
import { syncDeploymentOverdueFromExpectedReturn } from '../deployments/deployment-overdue-sync';
import { DUE_SOON_WINDOW_DAYS } from './notifications.constants';

function addDays(d: Date, days: number): Date {
  const x = new Date(d);
  x.setUTCDate(x.getUTCDate() + days);
  return x;
}

@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  private async markBorrowalsOverdue(): Promise<void> {
    await syncDeploymentOverdueFromExpectedReturn(this.prisma);
  }

  /** Keeps `Notification` rows in sync with current deployments and supplies items. */
  async syncNotifications(): Promise<void> {
    await this.markBorrowalsOverdue();

    const now = new Date();
    const windowEnd = addDays(now, DUE_SOON_WINDOW_DAYS);

    // --- Overdue deployments (one notification per open overdue deployment) ---
    const overdueDeployments = await this.prisma.deployment.findMany({
      where: {
        status: 'OVERDUE',
        dateReturned: null,
      },
      include: {
        item: { select: { description: true, article: true } },
      },
      orderBy: { expectedReturnAt: 'asc' },
    });

    const overdueKeys = new Set<string>();
    for (const dep of overdueDeployments) {
      const entityKey = `overdue:${dep.id}`;
      overdueKeys.add(entityKey);
      const itemLabel = dep.item?.description ?? 'Item';
      const issued = dep.issuedTo ? `Issued to ${dep.issuedTo}` : '';
      const expected = dep.expectedReturnAt
        ? `Expected return ${dep.expectedReturnAt.toISOString().slice(0, 10)}`
        : '';
      const title = 'Overdue deployment';
      const body = [itemLabel, issued, expected].filter(Boolean).join(' · ');
      await this.prisma.notification.upsert({
        where: { entityKey },
        create: {
          id: randomUUID(),
          type: NotificationType.OVERDUE_DEPLOYMENT,
          entityKey,
          title,
          body,
          linkHref: `/deployment-history/${dep.id}`,
          payload: { deploymentId: dep.id } as Prisma.InputJsonValue,
        },
        update: {
          title,
          body,
          linkHref: `/deployment-history/${dep.id}`,
          payload: { deploymentId: dep.id } as Prisma.InputJsonValue,
        },
      });
    }

    if (overdueKeys.size === 0) {
      await this.prisma.notification.deleteMany({
        where: { type: NotificationType.OVERDUE_DEPLOYMENT },
      });
    } else {
      await this.prisma.notification.deleteMany({
        where: {
          type: NotificationType.OVERDUE_DEPLOYMENT,
          entityKey: { notIn: [...overdueKeys] },
        },
      });
    }

    // --- Due soon (single digest): open borrowals due within 7 days, not overdue ---
    const dueSoonRows = await this.prisma.deployment.findMany({
      where: {
        dateReturned: null,
        expectedReturnAt: {
          gte: now,
          lte: windowEnd,
        },
        issuanceStatus: IssuanceStatus.BORROWED,
        status: { notIn: ['RETURNED', 'OVERDUE'] },
      },
      select: { id: true },
    });
    const dueSoonCount = dueSoonRows.length;
    const digestKey = 'dueSoon:digest';

    if (dueSoonCount > 0) {
      const title = 'Deployments due soon';
      const body = `${dueSoonCount} deployment${dueSoonCount === 1 ? '' : 's'} due within ${DUE_SOON_WINDOW_DAYS} days`;
      await this.prisma.notification.upsert({
        where: { entityKey: digestKey },
        create: {
          id: randomUUID(),
          type: NotificationType.DUE_SOON_DIGEST,
          entityKey: digestKey,
          title,
          body,
          linkHref: `/deployment-history?dueSoon=${DUE_SOON_WINDOW_DAYS}`,
          payload: {
            count: dueSoonCount,
            deploymentIds: dueSoonRows.map((r) => r.id),
          } as Prisma.InputJsonValue,
        },
        update: {
          title,
          body,
          linkHref: `/deployment-history?dueSoon=${DUE_SOON_WINDOW_DAYS}`,
          payload: {
            count: dueSoonCount,
            deploymentIds: dueSoonRows.map((r) => r.id),
          } as Prisma.InputJsonValue,
        },
      });
    } else {
      await this.prisma.notification.deleteMany({
        where: { entityKey: digestKey },
      });
    }

    // --- Supplies: per item low stock / out of stock ---
    const suppliesClass = await this.prisma.classification.findFirst({
      where: {
        name: { equals: SUPPLIES_CLASSIFICATION_NAME, mode: 'insensitive' },
      },
      select: { id: true },
    });

    const validSupplyKeys = new Set<string>();

    if (!suppliesClass) {
      await this.prisma.notification.deleteMany({
        where: {
          type: {
            in: [
              NotificationType.SUPPLIES_LOW_STOCK,
              NotificationType.SUPPLIES_OUT_OF_STOCK,
            ],
          },
        },
      });
    } else {
      const supplyItems = await this.prisma.item.findMany({
        where: { classificationId: suppliesClass.id, discardedAt: null },
        select: {
          id: true,
          description: true,
          article: true,
          quantity: true,
        },
      });

      for (const item of supplyItems) {
        const qty = item.quantity;
        const lowKey = `supplies:${item.id}:low`;
        const outKey = `supplies:${item.id}:out`;

        if (qty <= 0) {
          validSupplyKeys.add(outKey);
          await this.prisma.notification.deleteMany({
            where: { entityKey: lowKey },
          });
          const title = 'Supply out of stock';
          const body = `${item.description}${item.article ? ` (${item.article})` : ''}`;
          await this.prisma.notification.upsert({
            where: { entityKey: outKey },
            create: {
              id: randomUUID(),
              type: NotificationType.SUPPLIES_OUT_OF_STOCK,
              entityKey: outKey,
              title,
              body,
              linkHref: `/inventory/supplies`,
              payload: { itemId: item.id } as Prisma.InputJsonValue,
            },
            update: {
              title,
              body,
              linkHref: `/inventory/supplies`,
              payload: { itemId: item.id } as Prisma.InputJsonValue,
            },
          });
        } else if (qty <= SUPPLIES_LOW_STOCK_THRESHOLD) {
          validSupplyKeys.add(lowKey);
          await this.prisma.notification.deleteMany({
            where: { entityKey: outKey },
          });
          const title = 'Supply low stock';
          const body = `${item.description}${item.article ? ` (${item.article})` : ''} — ${qty} left (≤${SUPPLIES_LOW_STOCK_THRESHOLD})`;
          await this.prisma.notification.upsert({
            where: { entityKey: lowKey },
            create: {
              id: randomUUID(),
              type: NotificationType.SUPPLIES_LOW_STOCK,
              entityKey: lowKey,
              title,
              body,
              linkHref: `/inventory/supplies`,
              payload: { itemId: item.id } as Prisma.InputJsonValue,
            },
            update: {
              title,
              body,
              linkHref: `/inventory/supplies`,
              payload: { itemId: item.id } as Prisma.InputJsonValue,
            },
          });
        } else {
          await this.prisma.notification.deleteMany({
            where: { entityKey: { in: [lowKey, outKey] } },
          });
        }
      }

      if (validSupplyKeys.size === 0) {
        await this.prisma.notification.deleteMany({
          where: {
            type: {
              in: [
                NotificationType.SUPPLIES_LOW_STOCK,
                NotificationType.SUPPLIES_OUT_OF_STOCK,
              ],
            },
          },
        });
      } else {
        await this.prisma.notification.deleteMany({
          where: {
            type: {
              in: [
                NotificationType.SUPPLIES_LOW_STOCK,
                NotificationType.SUPPLIES_OUT_OF_STOCK,
              ],
            },
            entityKey: { notIn: [...validSupplyKeys] },
          },
        });
      }
    }
  }

  async listForUser(userId: string) {
    await this.syncNotifications();

    const rows = await this.prisma.notification.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        reads: {
          where: { userId },
          select: { readAt: true },
        },
      },
    });

    const notifications = rows.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      linkHref: n.linkHref,
      payload: n.payload,
      createdAt: n.createdAt.toISOString(),
      updatedAt: n.updatedAt.toISOString(),
      read: n.reads.length > 0,
    }));

    const unreadCount = notifications.filter((n) => !n.read).length;

    return { notifications, unreadCount };
  }

  async markRead(userId: string, notificationId: string) {
    await this.prisma.notificationRead.upsert({
      where: {
        userId_notificationId: { userId, notificationId },
      },
      create: {
        id: randomUUID(),
        userId,
        notificationId,
      },
      update: { readAt: new Date() },
    });
    return { ok: true };
  }

  async markAllRead(userId: string) {
    await this.syncNotifications();
    const all = await this.prisma.notification.findMany({ select: { id: true } });
    const ops = all.map((n) =>
      this.prisma.notificationRead.upsert({
        where: {
          userId_notificationId: { userId, notificationId: n.id },
        },
        create: {
          id: randomUUID(),
          userId,
          notificationId: n.id,
        },
        update: { readAt: new Date() },
      }),
    );
    await this.prisma.$transaction(ops);
    return { ok: true };
  }

  async assertNotificationExists(id: string) {
    const n = await this.prisma.notification.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!n) throw new NotFoundException('Notification not found');
  }
}
