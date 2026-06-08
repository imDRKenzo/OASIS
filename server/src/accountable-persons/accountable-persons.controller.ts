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
import { AccountablePersonsService } from './accountable-persons.service';
import { PrismaService } from '../common/prisma.service';
import { requireRole, requireUserId } from '../common/user-role.util';

const accountablePersonBodySchema = z.object({
  name: z.string().min(1),
  position: z.string().min(1),
  department: z.string().min(1),
  contactInfo: z.string().min(1),
});

const createSchema = accountablePersonBodySchema;

const updateSchema = accountablePersonBodySchema.partial();

@Controller('accountable-persons')
export class AccountablePersonsController {
  constructor(
    private readonly service: AccountablePersonsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  async findAll(@Headers('user-id') userId: string | undefined) {
    await requireUserId(userId);
    return this.service.findAll();
  }

  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @Headers('user-id') userId: string | undefined,
  ) {
    await requireUserId(userId);
    return this.service.findOne(id);
  }

  @Post()
  async create(
    @Body() body: unknown,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN, UserRole.STAFF]);
    const dto = createSchema.parse(body);
    return this.service.create(dto);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: unknown,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN, UserRole.STAFF]);
    const dto = updateSchema.parse(body);
    return this.service.update(id, dto);
  }

  @Delete(':id')
  async remove(
    @Param('id') id: string,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN]);
    await this.service.remove(id);
    return { ok: true };
  }
}
