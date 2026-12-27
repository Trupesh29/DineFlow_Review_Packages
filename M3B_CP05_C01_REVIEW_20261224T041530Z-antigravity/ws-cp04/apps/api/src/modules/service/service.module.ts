import { Module } from '@nestjs/common';
import { GuestServiceController } from './guest-service.controller.js';
import { ServiceController } from './service.controller.js';
import { ServiceService } from './service.service.js';

@Module({
  controllers: [ServiceController, GuestServiceController],
  providers: [ServiceService],
  exports: [ServiceService],
})
export class ServiceModule {}
