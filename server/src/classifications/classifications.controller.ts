import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Headers,
} from '@nestjs/common';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { ClassificationsService } from './classifications.service';
import { PrismaService } from '../common/prisma.service';
import { requireRole, requireUserId } from '../common/user-role.util';

const createSchema = z.object({
  name: z.string().min(1),
  description: z.string(),
});

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
});

@Controller('classifications')
export class ClassificationsController {
  constructor(
    private readonly classificationsService: ClassificationsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  async findAll(@Headers('user-id') userId: string | undefined) {
    await requireUserId(userId);
    return this.classificationsService.findAll();
  }

  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @Headers('user-id') userId: string | undefined,
  ) {
    await requireUserId(userId);
    return this.classificationsService.findOne(id);
  }

  @Post()
  async create(
    @Body() body: unknown,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN]);
    const dto = createSchema.parse(body);
    return this.classificationsService.create(dto);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: unknown,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN]);
    const dto = updateSchema.parse(body);
    return this.classificationsService.update(id, dto);
  }

  @Delete(':id')
  async remove(
    @Param('id') id: string,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN]);
    await this.classificationsService.remove(id);
    return { ok: true };
  }
}
