import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Post,
  Query,
  UnsupportedMediaTypeException,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { PhotoType, UserRole } from '@prisma/client';
import { diskStorage } from 'multer';
import { mkdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { PrismaService } from '../common/prisma.service';
import { requireRole, requireUserId } from '../common/user-role.util';
import { PhotosService } from './photos.service';

const uploadSchema = z
  .object({
    itemId: z.string().optional(),
    deploymentId: z.string().optional(),
    caption: z.string().trim().min(1).optional(),
    photoType: z.nativeEnum(PhotoType).optional(),
    takenAt: z.coerce.date().optional(),
  })
  .superRefine((v, ctx) => {
    if (!v.itemId && !v.deploymentId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'itemId or deploymentId is required',
        path: ['itemId'],
      });
    }

    if (v.deploymentId && v.photoType === PhotoType.ITEM) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Deployment uploads only allow DEPLOYMENT, RETURN, or DOCUMENTATION photo types',
        path: ['photoType'],
      });
    }

    if (!v.deploymentId && v.photoType && v.photoType !== PhotoType.ITEM) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Item uploads only allow ITEM photo type',
        path: ['photoType'],
      });
    }
  });

const listSchema = z
  .object({
    itemId: z.string().optional(),
    deploymentId: z.string().optional(),
  })
  .refine((v) => !!v.itemId || !!v.deploymentId, {
    message: 'itemId or deploymentId is required',
    path: ['itemId'],
  });

const allowedMime = new Set(['image/jpeg', 'image/png', 'image/webp']);
const maxFileSizeBytes = 10 * 1024 * 1024;

@Controller('photos')
export class PhotosController {
  constructor(
    private readonly photosService: PhotosService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  async list(
    @Query() raw: Record<string, string | string[] | undefined>,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [
      UserRole.ADMIN,
      UserRole.STAFF,
      UserRole.VIEWER,
    ]);
    const parsed = listSchema.parse(raw);
    return this.photosService.list(parsed);
  }

  @Post('upload')
  @UseInterceptors(
    FilesInterceptor('files', 10, {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          const dir = join(process.cwd(), 'uploads', 'photos');
          mkdirSync(dir, { recursive: true });
          cb(null, dir);
        },
        filename: (_req, file, cb) => {
          const extension = extname(file.originalname).toLowerCase();
          cb(null, `${Date.now()}-${randomUUID()}${extension}`);
        },
      }),
      fileFilter: (_req, file, cb) => {
        if (!allowedMime.has(file.mimetype)) {
          return cb(
            new UnsupportedMediaTypeException(
              'Only jpg, png, and webp images are allowed',
            ),
            false,
          );
        }
        return cb(null, true);
      },
      limits: { fileSize: maxFileSizeBytes },
    }),
  )
  async upload(
    @UploadedFiles() files: Express.Multer.File[],
    @Body() body: unknown,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN, UserRole.STAFF]);
    const parsed = uploadSchema.parse(body);
    if (!files || files.length === 0) {
      throw new BadRequestException('At least one image file is required');
    }
    for (const file of files) {
      if (!allowedMime.has(file.mimetype)) {
        throw new UnsupportedMediaTypeException(
          'Only jpg, png, and webp images are allowed',
        );
      }
      if (file.size > maxFileSizeBytes) {
        throw new BadRequestException('Each image must be 10MB or smaller');
      }
    }

    return this.photosService.createMany({
      ...parsed,
      uploadedById: uid,
      files,
    });
  }

  @Delete(':id')
  async remove(
    @Param('id') id: string,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await requireRole(this.prisma, uid, [UserRole.ADMIN, UserRole.STAFF]);
    return this.photosService.remove(id);
  }
}
