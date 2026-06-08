import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Headers,
} from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { requireUserId } from '../common/user-role.util';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  async list(@Headers('user-id') userId: string | undefined) {
    const uid = await requireUserId(userId);
    return this.notificationsService.listForUser(uid);
  }

  @Patch(':id/read')
  async markRead(
    @Param('id') id: string,
    @Headers('user-id') userId: string | undefined,
  ) {
    const uid = await requireUserId(userId);
    await this.notificationsService.assertNotificationExists(id);
    return this.notificationsService.markRead(uid, id);
  }

  @Post('read-all')
  async markAllRead(@Headers('user-id') userId: string | undefined) {
    const uid = await requireUserId(userId);
    return this.notificationsService.markAllRead(uid);
  }
}
