import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';
import { EventsGateway } from './events.gateway.js';
import { TestRecordsService } from './test-records.service.js';
import { TestRecordsController } from './test-records.controller.js';

@Module({
  controllers: [TestRecordsController],
  providers: [PrismaService, EventsGateway, TestRecordsService],
})
export class AppModule {}
