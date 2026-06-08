import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class ClassificationsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.classification.findMany({ orderBy: { name: 'asc' } });
  }

  async findOne(id: string) {
    const row = await this.prisma.classification.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Classification not found');
    return row;
  }

  create(data: Prisma.ClassificationCreateInput) {
    return this.prisma.classification.create({ data });
  }

  update(id: string, data: Prisma.ClassificationUpdateInput) {
    return this.prisma.classification.update({ where: { id }, data });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.classification.delete({ where: { id } });
  }
}
