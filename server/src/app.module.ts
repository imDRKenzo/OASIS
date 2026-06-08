import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { PrismaModule } from './common/prisma.module';
import { SessionMiddleware } from './common/session.middleware';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ClassificationsModule } from './classifications/classifications.module';
import { ItemsModule } from './items/items.module';
import { AccountablePersonsModule } from './accountable-persons/accountable-persons.module';
import { DeploymentsModule } from './deployments/deployments.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PhotosModule } from './photos/photos.module';
import { AuditModule } from './audit/audit.module';
import { AppController } from './app.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    LoggerModule.forRoot({
      pinoHttp: {
        ...(process.env.NODE_ENV === 'production'
          ? {}
          : {
              transport: {
                target: 'pino-pretty',
                options: { singleLine: true },
              },
            }),
      },
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    ClassificationsModule,
    ItemsModule,
    AccountablePersonsModule,
    DeploymentsModule,
    NotificationsModule,
    PhotosModule,
    AuditModule,
  ],
  controllers: [AppController],
  providers: [SessionMiddleware],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(SessionMiddleware).forRoutes('*');
  }
}
