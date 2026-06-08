import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Headers,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { IssuanceStatus, UserRole } from '@prisma/client';
import { DeploymentsService } from './deployments.service';
import { PrismaService } from '../common/prisma.service';
import { requireRole, requireUserId } from '../common/user-role.util';
import {
  createDeploymentSchema,
  updateDeploymentSchema,
} from './deployment-create.schema';
import { AuditService } from '../audit/audit.service';
import { AUDIT_ACTION, AUDIT_ENTITY } from '../audit/audit.actions';

const listQuerySchema = z.object({
  itemId: z.string().optional(),
  accountablePersonId: z.string().optional(),
  issuanceStatus: z.nativeEnum(IssuanceStatus).optional(),
  activeOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

@Controller('deployments')
export class DeploymentsController {
  constructor(
    private readonly service: DeploymentsService,
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  @Get()
  async findAll(
    @Query() raw: Record<string, string | string[] | undefined>,
    @Headers('user-id') userId: string | undefined,
  ) {
    await requireUserId(userId);
    const q = listQuerySchema.safeParse(raw);
    if (!q.success) throw new BadRequestException(q.error.flatten());
    return this.service.findAll(q.data);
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
    const dto = createDeploymentSchema.parse(body);
    const d = await this.service.create({
      item: { connect: { id: dto.itemId } },
      accountablePerson: { connect: { id: dto.accountablePersonId } },
      quantity: dto.quantity,
      deploymentDate: dto.deploymentDate,
      deploymentLocation: dto.deploymentLocation,
      expectedReturnAt: dto.expectedReturnAt ?? null,
      issuedBy: dto.issuedBy,
      issuedTo: dto.issuedTo,
      dateIssued: dto.dateIssued,
      dateReceived: dto.dateReceived ?? null,
      dateReturned: dto.dateReturned ?? null,
      transferFrom: dto.transferFrom ?? null,
      transferTo: dto.transferTo ?? null,
      issuanceStatus: dto.issuanceStatus,
      remarks: dto.remarks,
      status: dto.status,
      createdBy: { connect: { id: uid } },
    });
    const itemDesc =
      d.item &&
      typeof d.item === 'object' &&
      'description' in d.item &&
      typeof (d.item as { description: unknown }).description === 'string'
        ? (d.item as { description: string }).description
        : 'item';
    const person = d.accountablePerson?.name ?? 'recipient';
    await this.auditService.logFromUserId(uid, {
      action: AUDIT_ACTION.DEPLOYMENT_CREATED,
      entityType: AUDIT_ENTITY.DEPLOYMENT,
      entityId: d.id,
      summary: `Created ${String(d.issuanceStatus).toLowerCase()} deployment for "${itemDesc}" (${d.quantity} unit(s)) to ${person}.`,
    });
    return d;
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: unknown,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN, UserRole.STAFF]);
    const dto = updateDeploymentSchema.parse(body);
    const data: import('@prisma/client').Prisma.DeploymentUpdateInput = {};
    if (dto.itemId !== undefined) {
      data.item = { connect: { id: dto.itemId } };
    }
    if (dto.accountablePersonId !== undefined) {
      data.accountablePerson = { connect: { id: dto.accountablePersonId } };
    }
    if (dto.quantity !== undefined) data.quantity = dto.quantity;
    if (dto.deploymentDate !== undefined) {
      data.deploymentDate = dto.deploymentDate;
    }
    if (dto.deploymentLocation !== undefined) {
      data.deploymentLocation = dto.deploymentLocation;
    }
    if (dto.issuedBy !== undefined) data.issuedBy = dto.issuedBy;
    if (dto.issuedTo !== undefined) data.issuedTo = dto.issuedTo;
    if (dto.dateIssued !== undefined) data.dateIssued = dto.dateIssued;
    if (dto.expectedReturnAt !== undefined) {
      data.expectedReturnAt = dto.expectedReturnAt;
    }
    if (dto.dateReceived !== undefined) {
      data.dateReceived = dto.dateReceived;
    }
    if (dto.dateReturned !== undefined) {
      data.dateReturned = dto.dateReturned;
    }
    if (dto.transferFrom !== undefined) {
      data.transferFrom = dto.transferFrom;
    }
    if (dto.transferTo !== undefined) data.transferTo = dto.transferTo;
    if (dto.issuanceStatus !== undefined) {
      data.issuanceStatus = dto.issuanceStatus;
    }
    if (dto.remarks !== undefined) data.remarks = dto.remarks;
    if (dto.status !== undefined) data.status = dto.status;
    return this.service.update(id, data, uid);
  }
}
