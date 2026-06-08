import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Prisma, User, UserRole } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';

export type PublicUser = Omit<User, 'password'>;

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  private async ensureUsernameAvailable(
    username: string,
    excludeUserId?: string,
  ): Promise<void> {
    const existing = await this.prisma.user.findUnique({ where: { username } });
    if (existing && existing.id !== excludeUserId) {
      throw new BadRequestException('Username already exists');
    }
  }

  toPublic(user: User): PublicUser {
    const { password: _, ...rest } = user;
    return rest;
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { username } });
  }

  async findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async findAllPublic(): Promise<PublicUser[]> {
    const rows = await this.prisma.user.findMany({
      orderBy: { name: 'asc' },
    });
    return rows.map((u) => this.toPublic(u));
  }

  async findOnePublic(id: string): Promise<PublicUser> {
    const user = await this.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return this.toPublic(user);
  }

  async create(data: {
    name: string;
    username: string;
    password: string;
    avatarPath?: string | null;
    role: UserRole;
    office: string;
    dateEmployed: Date;
    dateResigned?: Date | null;
    isActive?: boolean;
  }): Promise<PublicUser> {
    await this.ensureUsernameAvailable(data.username);
    const hash = await bcrypt.hash(data.password, 10);
    const user = await this.prisma.user.create({
      data: {
        name: data.name,
        username: data.username,
        password: hash,
        avatarPath: data.avatarPath ?? null,
        role: data.role,
        office: data.office,
        dateEmployed: data.dateEmployed,
        dateResigned: data.dateResigned ?? null,
        isActive: data.isActive ?? true,
      },
    });
    return this.toPublic(user);
  }

  async update(
    id: string,
    data: Prisma.UserUpdateInput & { password?: string },
  ): Promise<PublicUser> {
    const existingUser = await this.findById(id);
    if (!existingUser) throw new NotFoundException('User not found');

    if (typeof data.username === 'string') {
      await this.ensureUsernameAvailable(data.username, id);
    }

    const wantsDeactivate =
      existingUser.role === UserRole.ADMIN &&
      existingUser.isActive &&
      data.isActive === false;

    if (wantsDeactivate) {
      const activeAdminCount = await this.prisma.user.count({
        where: {
          role: UserRole.ADMIN,
          isActive: true,
        },
      });
      if (activeAdminCount <= 1) {
        throw new BadRequestException(
          'Cannot deactivate the last active admin account.',
        );
      }
    }

    const { password, ...rest } = data;
    const updateData: Prisma.UserUpdateInput = { ...rest };
    if (password && typeof password === 'string') {
      updateData.password = await bcrypt.hash(password, 10);
    }
    const user = await this.prisma.user.update({
      where: { id },
      data: updateData,
    });
    return this.toPublic(user);
  }

  async updateSelf(
    userId: string,
    data: {
      name?: string;
      username?: string;
      password?: string;
      avatarPath?: string;
    },
  ): Promise<PublicUser> {
    const existingUser = await this.findById(userId);
    if (!existingUser) throw new NotFoundException('User not found');

    if (data.username) {
      await this.ensureUsernameAvailable(data.username, userId);
    }

    const updateData: Prisma.UserUpdateInput = {};
    if (data.name) updateData.name = data.name;
    if (data.username) updateData.username = data.username;
    if (data.avatarPath) updateData.avatarPath = data.avatarPath;
    if (data.password) {
      updateData.password = await bcrypt.hash(data.password, 10);
    }

    if (Object.keys(updateData).length === 0) {
      throw new BadRequestException('No profile changes provided');
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: updateData,
    });
    return this.toPublic(user);
  }

  async remove(id: string): Promise<void> {
    await this.findOnePublic(id);
    await this.prisma.user.delete({ where: { id } });
  }
}
