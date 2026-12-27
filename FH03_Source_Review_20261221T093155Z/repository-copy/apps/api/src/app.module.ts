import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { BillingModule } from './modules/billing/billing.module.js';
import { GuestAuthGuard, PermissionsGuard, StaffAuthGuard } from './modules/auth/guards/auth.guards.js';
import { HealthModule } from './modules/health/health.module.js';
import { KitchenModule } from './modules/kitchen/kitchen.module.js';
import { MenuModule } from './modules/menu/menu.module.js';
import { OperationsModule } from './modules/operations/operations.module.js';
import { OrdersModule } from './modules/orders/orders.module.js';
import { OutboxModule } from './modules/outbox/outbox.module.js';
import { RestaurantModule } from './modules/restaurant/restaurant.module.js';
import { ServiceModule } from './modules/service/service.module.js';
import { SessionsModule } from './modules/sessions/sessions.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    OutboxModule,
    RealtimeModule,
    HealthModule,
    OperationsModule,
    RestaurantModule,
    MenuModule,
    SessionsModule,
    OrdersModule,
    KitchenModule,
    ServiceModule,
    BillingModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: StaffAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_GUARD, useClass: GuestAuthGuard },
  ],
})
export class AppModule {}
