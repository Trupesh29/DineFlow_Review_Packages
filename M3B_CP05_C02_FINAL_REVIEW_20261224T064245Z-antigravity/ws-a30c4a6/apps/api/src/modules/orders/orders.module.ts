import { Module } from '@nestjs/common';
import { MenuModule } from '../menu/menu.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { OrderAcceptanceService } from './order-acceptance.service.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [MenuModule, SessionsModule],
  controllers: [OrdersController],
  providers: [OrdersService, OrderAcceptanceService],
  exports: [OrdersService, OrderAcceptanceService],
})
export class OrdersModule {}
