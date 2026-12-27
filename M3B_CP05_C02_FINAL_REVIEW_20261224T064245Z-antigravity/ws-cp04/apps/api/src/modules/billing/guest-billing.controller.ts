import { Controller, Get, Inject, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { type AuthenticatedGuestContext, CurrentGuest, GuestAuth } from '../auth/decorators/decorators.js';
import { BillingService } from './billing.service.js';

type HttpRes = { setHeader: (name: string, value: string) => void };

@ApiTags('guest-billing')
@Controller('guest')
export class GuestBillingController {
  constructor(@Inject(BillingService) private readonly billingService: BillingService) {}

  @GuestAuth('APPROVED')
  @Get('bill')
  getGuestBill(@CurrentGuest() guest: AuthenticatedGuestContext, @Res({ passthrough: true }) res: HttpRes) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return this.billingService.getGuestBill(guest);
  }

  @GuestAuth('APPROVED')
  @Get('receipt')
  getGuestReceipt(@CurrentGuest() guest: AuthenticatedGuestContext, @Res({ passthrough: true }) res: HttpRes) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return this.billingService.getGuestReceipt(guest);
  }
}
