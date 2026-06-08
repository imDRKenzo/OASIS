import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Headers,
  NotFoundException,
  UnsupportedMediaTypeException,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { extname, join } from 'node:path';
import { UsersService } from './users.service';
import { PrismaService } from '../common/prisma.service';
import { requireRole, requireUserId } from '../common/user-role.util';
import { AuditService } from '../audit/audit.service';
import { AUDIT_ACTION, AUDIT_ENTITY } from '../audit/audit.actions';

const createUserSchema = z.object({
  name: z.string().min(1),
  username: z.string().min(1),
  password: z.string().min(1),
  role: z.nativeEnum(UserRole),
  office: z.string().min(1),
  dateEmployed: z.coerce.date(),
  dateResigned: z.coerce.date().nullable().optional(),
  isActive: z.boolean().optional(),
});

const updateUserSchema = z.object({
  name: z.string().min(1).optional(),
  username: z.string().min(1).optional(),
  password: z.string().min(1).optional(),
  role: z.nativeEnum(UserRole).optional(),
  office: z.string().min(1).optional(),
  dateEmployed: z.coerce.date().optional(),
  dateResigned: z.coerce.date().nullable().optional(),
  isActive: z.boolean().optional(),
});

const updateSelfSchema = z
  .object({
    name: z.string().min(1).optional(),
    username: z.string().min(1).optional(),
    password: z.string().min(1).optional(),
  })
  .strict();

const allowedAvatarMime = new Set(['image/jpeg', 'image/png', 'image/webp']);
const maxAvatarFileSizeBytes = 5 * 1024 * 1024;

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  @Get()
  async findAll(@Headers('user-id') userId: string | undefined) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [
      UserRole.ADMIN,
      UserRole.STAFF,
      UserRole.VIEWER,
    ]);
    return this.usersService.findAllPublic();
  }

  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [
      UserRole.ADMIN,
      UserRole.STAFF,
      UserRole.VIEWER,
    ]);
    return this.usersService.findOnePublic(id);
  }

  @Post()
  async create(
    @Body() body: unknown,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN]);
    const dto = createUserSchema.parse(body);
    const created = await this.usersService.create(dto);
    await this.auditService.logFromUserId(uid, {
      action: AUDIT_ACTION.USER_CREATED,
      entityType: AUDIT_ENTITY.USER,
      entityId: created.id,
      summary: `Created user ${created.name} (@${created.username}) with role ${created.role}.`,
    });
    return created;
  }

  @Patch('me')
  async updateMe(
    @Body() body: unknown,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [
      UserRole.ADMIN,
      UserRole.STAFF,
      UserRole.VIEWER,
    ]);
    const dto = updateSelfSchema.parse(body);
    return this.usersService.updateSelf(uid, dto);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: unknown,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN]);
    const dto = updateUserSchema.parse(body);
    const before = await this.prisma.user.findUnique({
      where: { id },
      select: {
        name: true,
        username: true,
        role: true,
        isActive: true,
        office: true,
        dateEmployed: true,
        dateResigned: true,
      },
    });
    if (!before) {
      throw new NotFoundException('User not found');
    }
    const after = await this.usersService.update(id, dto);
    const changes: string[] = [];
    if (dto.name !== undefined && dto.name !== before.name) {
      changes.push(`display name "${before.name}" → "${after.name}"`);
    }
    if (dto.username !== undefined && dto.username !== before.username) {
      changes.push(`username @${before.username} → @${after.username}`);
    }
    if (dto.role !== undefined && dto.role !== before.role) {
      changes.push(`role ${before.role} → ${after.role}`);
    }
    if (dto.isActive !== undefined && dto.isActive !== before.isActive) {
      changes.push(
        after.isActive ? 'account reactivated' : 'account deactivated',
      );
    }
    if (dto.office !== undefined && dto.office !== before.office) {
      changes.push(`office "${before.office}" → "${after.office}"`);
    }
    if (
      dto.dateEmployed !== undefined &&
      before.dateEmployed.getTime() !== after.dateEmployed.getTime()
    ) {
      changes.push('employment date updated');
    }
    if (dto.dateResigned !== undefined) {
      const bt = before.dateResigned?.getTime() ?? null;
      const at = after.dateResigned?.getTime() ?? null;
      if (bt !== at) changes.push('resignation date updated');
    }
    if (dto.password) changes.push('password reset');
    const summary =
      changes.length > 0
        ? `Updated user ${after.name} (@${after.username}): ${changes.join('; ')}.`
        : `Saved user ${after.name} (@${after.username}) with no tracked field changes.`;
    await this.auditService.logFromUserId(uid, {
      action: AUDIT_ACTION.USER_UPDATED,
      entityType: AUDIT_ENTITY.USER,
      entityId: id,
      summary,
    });
    return after;
  }

  @Post('me/avatar')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          const dir = join(process.cwd(), 'uploads', 'avatars');
          mkdirSync(dir, { recursive: true });
          cb(null, dir);
        },
        filename: (_req, file, cb) => {
          const extension = extname(file.originalname).toLowerCase();
          cb(null, `${Date.now()}-${randomUUID()}${extension}`);
        },
      }),
      fileFilter: (_req, file, cb) => {
        if (!allowedAvatarMime.has(file.mimetype)) {
          return cb(
            new UnsupportedMediaTypeException(
              'Only jpg, png, and webp images are allowed',
            ),
            false,
          );
        }
        return cb(null, true);
      },
      limits: { fileSize: maxAvatarFileSizeBytes },
    }),
  )
  async uploadMyAvatar(
    @UploadedFile() file: Express.Multer.File,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [
      UserRole.ADMIN,
      UserRole.STAFF,
      UserRole.VIEWER,
    ]);
    if (!file) {
      throw new BadRequestException('Avatar image file is required');
    }
    if (file.size > maxAvatarFileSizeBytes) {
      throw new BadRequestException('Avatar image must be 5MB or smaller');
    }
    return this.usersService.updateSelf(uid, {
      avatarPath: `/uploads/avatars/${file.filename}`,
    });
  }

  @Delete(':id')
  async remove(
    @Param('id') id: string,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN]);
    const target = await this.prisma.user.findUnique({
      where: { id },
      select: { name: true, username: true },
    });
    if (!target) {
      throw new NotFoundException('User not found');
    }
    await this.auditService.logFromUserId(uid, {
      action: AUDIT_ACTION.USER_DELETED,
      entityType: AUDIT_ENTITY.USER,
      entityId: id,
      summary: `Deleted user account ${target.name} (@${target.username}).`,
    });
    await this.usersService.remove(id);
    return { ok: true };
  }
}
