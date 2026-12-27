import { Module } from '@nestjs/common';
import { BillingController } from './billing.controller.js';
import { BillingService } from './billing.service.js';
import { GuestBillingController } from './guest-billing.controller.js';

@Module({
  controllers: [BillingController, GuestBillingController],
  providers: [BillingService],
  exports: [BillingService],
})
export class BillingModule {}
