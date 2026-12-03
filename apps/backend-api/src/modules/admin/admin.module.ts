import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module';
import { ServicesModule } from '../services/services.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [ServicesModule, OrdersModule],
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
