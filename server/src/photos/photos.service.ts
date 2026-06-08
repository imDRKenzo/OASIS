import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PhotoType, Prisma } from '@prisma/client';
import { unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PrismaService } from '../common/prisma.service';

type CreateManyInput = {
  itemId?: string;
  deploymentId?: string;
  caption?: string | null;
  photoType?: PhotoType;
  uploadedById: string;
  takenAt?: Date;
  files: Array<{ filename: string }>;
};

@Injectable()
export class PhotosService {
  private readonly uploadRoot = resolve(process.cwd(), 'uploads');

  constructor(private readonly prisma: PrismaService) {}

  private toPublicFilePath(filename: string): string {
    return `/uploads/photos/${filename}`;
  }

  private toDiskPath(filePath: string): string {
    const normalized = filePath.replace(/^\/+/, '');
    return resolve(process.cwd(), normalized);
  }

  private ensureSafeUploadPath(absPath: string): void {
    const root = `${this.uploadRoot}`;
    if (!absPath.startsWith(root)) {
      throw new BadRequestException('Invalid file path');
    }
  }

  async list(query: { itemId?: string; deploymentId?: string }) {
    if (!query.itemId && !query.deploymentId) {
      throw new BadRequestException(
        'itemId or deploymentId is required to list photos',
      );
    }

    return this.prisma.itemPhoto.findMany({
      where: {
        itemId: query.itemId,
        deploymentId: query.deploymentId,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createMany(input: CreateManyInput) {
    if (!input.itemId && !input.deploymentId) {
      throw new BadRequestException('itemId or deploymentId is required');
    }
    if (input.files.length === 0) {
      throw new BadRequestException('At least one image file is required');
    }

    let resolvedItemId = input.itemId;
    if (input.deploymentId) {
      const deployment = await this.prisma.deployment.findUnique({
        where: { id: input.deploymentId },
        select: { id: true, itemId: true },
      });
      if (!deployment) {
        throw new NotFoundException('Deployment not found');
      }
      if (resolvedItemId && resolvedItemId !== deployment.itemId) {
        throw new BadRequestException(
          'itemId does not match deployment itemId',
        );
      }
      resolvedItemId = deployment.itemId;
    }

    if (resolvedItemId) {
      const item = await this.prisma.item.findUnique({
        where: { id: resolvedItemId },
        select: { id: true, discardedAt: true },
      });
      if (!item) {
        throw new NotFoundException('Item not found');
      }
      if (item.discardedAt) {
        throw new BadRequestException('Cannot add photos to a discarded item');
      }
    }

    const resolvedPhotoType =
      input.photoType ??
      (input.deploymentId ? PhotoType.DEPLOYMENT : PhotoType.ITEM);

    if (input.deploymentId && resolvedPhotoType === PhotoType.ITEM) {
      throw new BadRequestException(
        'Deployment uploads only allow DEPLOYMENT, RETURN, or DOCUMENTATION photo types',
      );
    }

    if (!input.deploymentId && resolvedPhotoType !== PhotoType.ITEM) {
      throw new BadRequestException('Item uploads only allow ITEM photo type');
    }

    const writes: Prisma.ItemPhotoCreateManyInput[] = input.files.map((file) => ({
      itemId: resolvedItemId as string,
      deploymentId: input.deploymentId ?? null,
      filePath: this.toPublicFilePath(file.filename),
      caption: input.caption ?? null,
      photoType: resolvedPhotoType,
      takenAt: input.takenAt ?? new Date(),
      uploadedById: input.uploadedById,
    }));

    await this.prisma.itemPhoto.createMany({ data: writes });

    return this.prisma.itemPhoto.findMany({
      where: {
        itemId: resolvedItemId,
        deploymentId: input.deploymentId ?? null,
        uploadedById: input.uploadedById,
        filePath: { in: writes.map((row) => row.filePath) },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async remove(photoId: string) {
    const photo = await this.prisma.itemPhoto.findUnique({
      where: { id: photoId },
    });
    if (!photo) {
      throw new NotFoundException('Photo not found');
    }

    await this.prisma.itemPhoto.delete({ where: { id: photoId } });

    const absPath = this.toDiskPath(photo.filePath);
    this.ensureSafeUploadPath(absPath);
    await unlink(absPath).catch(() => {});
    return { ok: true };
  }
}
