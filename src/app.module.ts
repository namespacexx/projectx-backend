import { Controller, Get, Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { BusinessesModule } from './businesses/businesses.module';
import { ConnectionsModule } from './connections/connections.module';
import { DatabaseModule } from './database/db.module';
import { DiscoveryModule } from './discovery/discovery.module';
import { EnquiriesModule } from './enquiries/enquiries.module';
import { ListingsModule } from './listings/listings.module';
import { MessagesModule } from './messages/messages.module';
import { NotificationsModule } from './notifications/notifications.module';
import { UploadsModule } from './uploads/uploads.module';
import { UsersModule } from './users/users.module';

@Controller('health')
class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'projectx-api',
      timestamp: new Date().toISOString(),
    };
  }
}

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    UsersModule,
    BusinessesModule,
    ConnectionsModule,
    ListingsModule,
    EnquiriesModule,
    MessagesModule,
    NotificationsModule,
    UploadsModule,
    DiscoveryModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
