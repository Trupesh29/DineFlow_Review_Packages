import { Module } from '@nestjs/common';
import { MenuController } from './menu.controller.js';
import { MenuQuotationService } from './menu-quotation.service.js';
import { MenuService } from './menu.service.js';

@Module({
  controllers: [MenuController],
  providers: [MenuService, MenuQuotationService],
  exports: [MenuService, MenuQuotationService],
})
export class MenuModule {}
