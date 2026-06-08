import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Headers,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { z } from 'zod';
import { ItemStatus, UserRole } from '@prisma/client';
import { ItemsService } from './items.service';
import { PrismaService } from '../common/prisma.service';
import { requireRole, requireUserId } from '../common/user-role.util';

/** Nest/Express may pass a single string or string[] for repeated query keys. */
function parseQueryBooleanFlag(v: unknown): boolean | undefined {
  if (v === 'true' || v === true || v === 1 || v === '1') return true;
  if (v === 'false' || v === false || v === 0 || v === '0') return false;
  if (Array.isArray(v) && v.length > 0) return parseQueryBooleanFlag(v[0]);
  return undefined;
}

const listQuerySchema = z
  .object({
    search: z.string().optional(),
    classificationId: z.string().optional(),
    /** When true, return only UNSERVICEABLE or ON_HOLD items (ignores `status`). */
    needsAttention: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => v === 'true'),
    /** When true, exclude items whose classification name is "Supplies" (consumables). */
    excludeSupplies: z
      .preprocess((v) => parseQueryBooleanFlag(v), z.boolean().optional()),
    /** When true, return only items in the Supplies classification. */
    suppliesOnly: z
      .preprocess((v) => parseQueryBooleanFlag(v), z.boolean().optional()),
    /** When true, return only discarded (soft-deleted) items. Default lists active items only. */
    discardedOnly: z
      .preprocess((v) => parseQueryBooleanFlag(v), z.boolean().optional()),
    status: z.preprocess(
      (v) => (v === '' || v === undefined ? undefined : v),
      z.nativeEnum(ItemStatus).optional(),
    ),
    page: z.coerce.number().int().min(1).default(1),
    /** Max page size (reports/borrow flows may request larger pages). */
    limit: z.coerce.number().int().min(1).max(1000).default(50),
    sortBy: z
      .enum([
        'id',
        'createdAt',
        'updatedAt',
        'description',
        'quantity',
        'classification',
        'dateIssued',
        'deliveryDate',
        'unitValue',
      ])
      .default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .superRefine((val, ctx) => {
    if (val.excludeSupplies && val.suppliesOnly) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'excludeSupplies and suppliesOnly cannot both be true',
      });
    }
  });

const createItemSchema = z.object({
  classificationId: z.string().min(1),
  accountablePersonId: z.string().min(1),
  article: z.string().nullable().optional(),
  description: z.string().min(1),
  serialNumber: z.string().nullable().optional(),
  propertyNumber: z.string().nullable().optional(),
  unitOfMeasure: z.string().min(1),
  unitValue: z.number().nullable().optional(),
  quantity: z.number().int().min(0),
  deliveryDate: z.coerce.date(),
  dateIssued: z.coerce.date(),
  location: z.string().min(1),
  status: z.nativeEnum(ItemStatus).optional(),
  addedById: z.string().min(1),
});

const updateItemSchema = createItemSchema
  .omit({ accountablePersonId: true })
  .partial();

const transferAccountabilitySchema = z.object({
  accountablePersonId: z.string().min(1),
  note: z.string().nullable().optional(),
});

@Controller('items')
export class ItemsController {
  constructor(
    private readonly itemsService: ItemsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('dashboard')
  async dashboard(@Headers('user-id') userId: string | undefined) {
    await requireUserId(userId);
    return this.itemsService.dashboardStats();
  }

  @Get()
  async findAll(
    @Query() raw: Record<string, string | string[] | undefined>,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    const q = listQuerySchema.safeParse(raw);
    if (!q.success) {
      throw new BadRequestException(q.error.flatten());
    }
    if (q.data.discardedOnly) {
      await requireRole(this.prisma, uid, [UserRole.ADMIN]);
    }
    return this.itemsService.findAllPaginated(q.data);
  }

  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @Headers('user-id') userId: string | undefined,
  ) {
    await requireUserId(userId);
    return this.itemsService.findOne(id);
  }

  @Post()
  async create(
    @Body() body: unknown,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN, UserRole.STAFF]);
    const dto = createItemSchema.parse(body);
    return this.itemsService.create(
      {
      classification: { connect: { id: dto.classificationId } },
      accountablePerson: { connect: { id: dto.accountablePersonId } },
      article: dto.article ?? null,
      description: dto.description,
      serialNumber: dto.serialNumber ?? null,
      propertyNumber: dto.propertyNumber ?? null,
      unitOfMeasure: dto.unitOfMeasure,
      unitValue: dto.unitValue ?? null,
      quantity: dto.quantity,
      deliveryDate: dto.deliveryDate,
      dateIssued: dto.dateIssued,
      location: dto.location,
      status: dto.status ?? ItemStatus.SERVICEABLE,
      addedBy: { connect: { id: dto.addedById } },
      accountabilityHistory: {
        create: {
          accountablePerson: { connect: { id: dto.accountablePersonId } },
          assignedBy: { connect: { id: dto.addedById } },
          note: null,
        },
      },
    },
      uid,
    );
  }

  @Post(':id/transfer-accountability')
  async transferAccountability(
    @Param('id') id: string,
    @Body() body: unknown,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN, UserRole.STAFF]);
    const dto = transferAccountabilitySchema.parse(body);
    return this.itemsService.transferAccountability(id, {
      accountablePersonId: dto.accountablePersonId,
      assignedById: uid,
      note: dto.note ?? null,
    });
  }

  @Post(':id/restore')
  async restore(
    @Param('id') id: string,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN]);
    await this.itemsService.restore(id, uid);
    return { ok: true };
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: unknown,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN, UserRole.STAFF]);
    const dto = updateItemSchema.parse(body);
    const data: import('@prisma/client').Prisma.ItemUpdateInput = {};
    if (dto.classificationId !== undefined) {
      data.classification = { connect: { id: dto.classificationId } };
    }
    if (dto.article !== undefined) data.article = dto.article;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.serialNumber !== undefined) data.serialNumber = dto.serialNumber;
    if (dto.propertyNumber !== undefined) {
      data.propertyNumber = dto.propertyNumber;
    }
    if (dto.unitOfMeasure !== undefined) {
      data.unitOfMeasure = dto.unitOfMeasure;
    }
    if (dto.unitValue !== undefined) data.unitValue = dto.unitValue;
    if (dto.quantity !== undefined) data.quantity = dto.quantity;
    if (dto.deliveryDate !== undefined) data.deliveryDate = dto.deliveryDate;
    if (dto.dateIssued !== undefined) data.dateIssued = dto.dateIssued;
    if (dto.location !== undefined) data.location = dto.location;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.addedById !== undefined) {
      data.addedBy = { connect: { id: dto.addedById } };
    }
    return this.itemsService.update(id, data, uid);
  }

  @Delete(':id')
  async discard(
    @Param('id') id: string,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN]);
    await this.itemsService.discard(id, uid);
    return { ok: true };
  }
}
