import { Body, Controller, Get, Inject, Param, Post, Query, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  beginCheckoutSchema,
  billStatusSchema,
  correctPaymentMethodSchema,
  createBillAdjustmentSchema,
  finalizeBillSchema,
  reopenBillSchema,
  resolveUncertaintySchema,
  reverseSettlementSchema,
  settleBillSchema,
  type BeginCheckoutInput,
  type BillStatusDto,
  type CorrectPaymentMethodInput,
  type CreateBillAdjustmentInput,
  type FinalizeBillInput,
  type ReopenBillInput,
  type ResolveUncertaintyInput,
  type ReverseSettlementInput,
  type SettleBillInput,
  type StaffIdentityDto,
} from '@dineflow/contracts';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { PERMISSIONS } from '../auth/auth.constants.js';
import { CurrentStaff, RequirePermissions } from '../auth/decorators/decorators.js';
import { BillingService } from './billing.service.js';

type HttpReq = { headers: Record<string, string | string[] | undefined>; requestId?: string };
type HttpRes = { setHeader: (name: string, value: string) => void };

@ApiTags('billing')
@Controller('billing')
export class BillingController {
  constructor(@Inject(BillingService) private readonly billingService: BillingService) {}

  @Get('bills')
  @RequirePermissions(PERMISSIONS.BILLING_READ)
  getBills(
    @CurrentStaff() staff: StaffIdentityDto,
    @Query('status') statusRaw: string | undefined,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    let status: BillStatusDto | undefined;
    if (statusRaw) {
      status = billStatusSchema.parse(statusRaw);
    }
    return this.billingService.getBills(staff, status);
  }

  @Get('bills/:id')
  @RequirePermissions(PERMISSIONS.BILLING_READ)
  getBillDetail(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') billId: string,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return this.billingService.getBillDetail(staff, billId);
  }

  @Post('sessions/:id/begin-checkout')
  @RequirePermissions(PERMISSIONS.BILLING_SETTLE)
  beginCheckout(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') sessionId: string,
    @Body(new ZodValidationPipe(beginCheckoutSchema)) body: BeginCheckoutInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.billingService.beginCheckout(staff, sessionId, body, idemKey, req.requestId);
  }

  @Post('bills/:id/finalize')
  @RequirePermissions(PERMISSIONS.BILLING_SETTLE)
  finalizeBill(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') billId: string,
    @Body(new ZodValidationPipe(finalizeBillSchema)) body: FinalizeBillInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.billingService.finalizeBill(staff, billId, body, idemKey, req.requestId);
  }

  @Post('bills/:id/settle')
  @RequirePermissions(PERMISSIONS.BILLING_SETTLE)
  settleBill(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') billId: string,
    @Body(new ZodValidationPipe(settleBillSchema)) body: SettleBillInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.billingService.settleBill(staff, billId, body, idemKey, req.requestId);
  }

  @Post('bills/:id/adjustments')
  @RequirePermissions(PERMISSIONS.BILLING_ADJUST)
  createBillAdjustment(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') billId: string,
    @Body(new ZodValidationPipe(createBillAdjustmentSchema)) body: CreateBillAdjustmentInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.billingService.createBillAdjustment(staff, billId, body, idemKey, req.requestId);
  }

  @Post('bills/:id/reopen')
  @RequirePermissions(PERMISSIONS.BILLING_REOPEN_CHECKOUT)
  reopenBill(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') billId: string,
    @Body(new ZodValidationPipe(reopenBillSchema)) body: ReopenBillInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.billingService.reopenBill(staff, billId, body, idemKey, req.requestId);
  }

  @Post('bills/:id/resolve-uncertainty')
  @RequirePermissions(PERMISSIONS.BILLING_SETTLE)
  resolveUncertainty(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') billId: string,
    @Body(new ZodValidationPipe(resolveUncertaintySchema)) body: ResolveUncertaintyInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.billingService.resolveUncertainty(staff, billId, body, idemKey, req.requestId);
  }

  @Post('bills/:id/reverse-settlement')
  @RequirePermissions(PERMISSIONS.BILLING_REVERSE_SETTLEMENT)
  reverseSettlement(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') billId: string,
    @Body(new ZodValidationPipe(reverseSettlementSchema)) body: ReverseSettlementInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.billingService.reverseSettlement(staff, billId, body, idemKey, req.requestId);
  }

  @Post('bills/:id/correct-payment-method')
  @RequirePermissions(PERMISSIONS.BILLING_REVERSE_SETTLEMENT)
  correctPaymentMethod(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') billId: string,
    @Body(new ZodValidationPipe(correctPaymentMethodSchema)) body: CorrectPaymentMethodInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.billingService.correctPaymentMethod(staff, billId, body, idemKey, req.requestId);
  }

  @Get('receipts/:id')
  @RequirePermissions(PERMISSIONS.BILLING_READ)
  getReceipt(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') receiptId: string,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return this.billingService.getReceipt(staff, receiptId);
  }
}
