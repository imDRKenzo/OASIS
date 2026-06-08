import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class AccountablePersonsService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    const persons = await this.prisma.accountablePerson.findMany({
      orderBy: { name: 'asc' },
    });

    // Fetch active-deployment counts and item-custody counts in one round-trip each
    const [deploymentCounts, itemCounts] = await Promise.all([
      this.prisma.deployment.groupBy({
        by: ['accountablePersonId'],
        where: { dateReturned: null },
        _count: { _all: true },
      }),
      this.prisma.item.groupBy({
        by: ['accountablePersonId'],
        where: { discardedAt: null },
        _count: { _all: true },
      }),
    ]);

    const activeByPerson = new Map(
      deploymentCounts.map((r) => [r.accountablePersonId, r._count._all]),
    );
    const itemsByPerson = new Map(
      itemCounts.map((r) => [r.accountablePersonId, r._count._all]),
    );

    return persons.map((p) => ({
      ...p,
      _count: {
        activeDeployments: activeByPerson.get(p.id) ?? 0,
        itemsHeld: itemsByPerson.get(p.id) ?? 0,
      },
    }));
  }

  async findOne(id: string) {
    const [row, items] = await Promise.all([
      this.prisma.accountablePerson.findUnique({
        where: { id },
        include: {
          deployments: {
            orderBy: { deploymentDate: 'desc' },
            include: { item: { include: { classification: true } } },
          },
        },
      }),
      this.prisma.item.findMany({
        where: { accountablePersonId: id, discardedAt: null },
        orderBy: { createdAt: 'desc' },
        include: { classification: true },
      }),
    ]);

    if (!row) throw new NotFoundException('Accountable person not found');
    return { ...row, items };
  }

  create(data: Prisma.AccountablePersonCreateInput) {
    return this.prisma.accountablePerson.create({ data });
  }

  update(id: string, data: Prisma.AccountablePersonUpdateInput) {
    return this.prisma.accountablePerson.update({ where: { id }, data });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.accountablePerson.delete({ where: { id } });
  }
}
