
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { EmailModule } from './email/email.module';
import { PateintModule } from './pateint/pateint.module';
import { PrismaModule } from './prisma/prisma.module';
import { PharmacyModule } from './pharmacy/pharmacy.module';
import { MedicineModule } from './medicine/medicine.module';
import { RedisModule } from './redis/redis.module';
import { OrderModule } from './orders/orders.module';
import { PriscriptionModule } from './prescription/prescription.module';
import { InventoryModule } from './inventory/inventory.module';
import { MedicationReminderModule} from './medication-reminder/medication-reminder.module';
import { NotificationModule } from './notification/notification.module';
import { RemindersModule } from './reminders/reminders.module';
import { MessagesModule } from './messages/messages.module';
import { NotificationsModule } from './notifications/notifications.module';
import { DashboardModule } from './dashboard/dashboard.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    AuthModule,
    PrismaModule,
    PateintModule,
    EmailModule,
    PharmacyModule,
    MedicineModule,
    RedisModule,
    OrderModule,
    PriscriptionModule,
    InventoryModule,
    MedicationReminderModule,
    NotificationModule,
    RemindersModule,
    MessagesModule,
    NotificationsModule,
    DashboardModule,

  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}