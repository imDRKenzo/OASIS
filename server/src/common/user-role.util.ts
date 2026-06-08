import {
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from './prisma.service';

export async function requireUserId(
  userId: string | undefined,
): Promise<string> {
  if (!userId) {
    throw new UnauthorizedException('Authentication required');
  }
  return userId;
}

export async function requireRole(
  prisma: PrismaService,
  userId: string,
  allowed: UserRole[],
): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new UnauthorizedException('User not found');
  }
  if (!allowed.includes(user.role)) {
    throw new ForbiddenException('Insufficient permissions');
  }
}
