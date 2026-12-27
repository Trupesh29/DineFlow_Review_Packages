import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Post, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  cancelOrderItemSchema,
  guestInitialOrderSchema,
  guestOrderReconcileSchema,
  type GuestOrderReconcileInput,
  guestOrderCreateSchema,
  guestOrderWithdrawSchema,
  guestQuoteRequestSchema,
  orderDecisionStatusSchema,
  staffOrderAcceptSchema,
  staffOrderRejectSchema,
  staffPosOrderCreateSchema,
  staffPosQuoteRequestSchema,
  type CancelOrderItemInput,
  type GuestInitialOrderInput,
  type GuestOrderCreateInput,
  type GuestOrderWithdrawInput,
  type GuestQuoteRequestInput,
  type OrderDecisionStatusDto,
  type StaffIdentityDto,
  type StaffOrderAcceptInput,
  type StaffOrderRejectInput,
  type StaffPosOrderCreateInput,
  type StaffPosQuoteRequestInput,
} from '@dineflow/contracts';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import {
  GUEST_BOOTSTRAP_COOKIE,
  GUEST_CSRF_COOKIE,
  GUEST_SESSION_COOKIE,
  parseCookieHeader,
  PERMISSIONS,
} from '../auth/auth.constants.js';
import {
  CurrentGuest,
  CurrentStaff,
  GuestAuth,
  Public,
  RequirePermissions,
  type AuthenticatedGuestContext,
} from '../auth/decorators/decorators.js';
import { OrdersService } from './orders.service.js';

interface HttpReq {
  headers: Record<string, string | string[] | undefined>;
  ip?: string;
  socket?: { remoteAddress?: string };
  requestId?: string;
}

interface HttpRes {
  setHeader(name: string, value: string): void;
  cookie(
    name: string,
    val: string,
    options: { httpOnly: boolean; secure: boolean; sameSite: 'lax'; path: string; maxAge: number },
  ): void;
}

function setGuestCookies(res: HttpRes, rawToken: string, rawCsrf: string, maxAgeMs: number): void {
  const isProd = process.env.NODE_ENV === 'production';
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.cookie(GUEST_SESSION_COOKIE, rawToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: Math.max(1000, maxAgeMs),
  });
  res.cookie(GUEST_CSRF_COOKIE, rawCsrf, {
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: Math.max(1000, maxAgeMs),
  });
}

@ApiTags('orders')
@Controller()
export class OrdersController {
  constructor(@Inject(OrdersService) private readonly ordersService: OrdersService) {}

  // -------------------------------------------------------------------------
  // Guest Quotation & Ordering Endpoints
  // -------------------------------------------------------------------------

  @Public()
  @Post('guest/orders/quote')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Compute authoritative server quotation and demo tax estimate for guest cart' })
  quoteGuestOrder(
    @Body(new ZodValidationPipe(guestQuoteRequestSchema)) body: GuestQuoteRequestInput,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return this.ordersService.quoteGuestOrder(body);
  }

  @Public()
  @Post('guest/orders/initial')
  @ApiOperation({ summary: 'Submit initial guest order (atomically creates PENDING order + PROVISIONAL credential)' })
  async submitInitialGuestOrder(
    @Body(new ZodValidationPipe(guestInitialOrderSchema)) body: GuestInitialOrderInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    const ip = req.ip ?? req.socket?.remoteAddress ?? '127.0.0.1';
    const cookies = parseCookieHeader(typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined);
    const csrfHeader = typeof req.headers['x-csrf-token'] === 'string' ? req.headers['x-csrf-token'] : '';
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;

    const result = await this.ordersService.submitInitialGuestOrder(
      body,
      cookies[GUEST_BOOTSTRAP_COOKIE],
      csrfHeader,
      ip,
      idemKey,
      req.requestId,
    );

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    if (result.rawToken && result.rawCsrfToken) {
      setGuestCookies(res, result.rawToken, result.rawCsrfToken, result.maxAgeMs);
    }
    return result.response;
  }

  @Public()
  @Post('guest/orders/initial/reconcile')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Settle an unanswered first order: report it, or void its key so it can never commit' })
  reconcileInitialGuestOrder(
    @Body(new ZodValidationPipe(guestOrderReconcileSchema)) body: GuestOrderReconcileInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const ip = req.ip ?? req.socket?.remoteAddress ?? '127.0.0.1';
    const cookies = parseCookieHeader(typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined);
    const csrfHeader = typeof req.headers['x-csrf-token'] === 'string' ? req.headers['x-csrf-token'] : '';
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.ordersService.reconcileInitialGuestOrder(body, cookies[GUEST_BOOTSTRAP_COOKIE], csrfHeader, ip, idemKey);
  }

  @GuestAuth('APPROVED')
  @Post('guest/orders/reconcile')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Settle an unanswered additional order' })
  reconcileGuestOrder(
    @CurrentGuest() guest: AuthenticatedGuestContext,
    @Body(new ZodValidationPipe(guestOrderReconcileSchema)) body: GuestOrderReconcileInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.ordersService.reconcileGuestOrder(guest, body, idemKey);
  }

  @GuestAuth('APPROVED')
  @Post('guest/orders')
  @ApiOperation({ summary: 'Submit additional guest order for an approved browser' })
  submitGuestOrder(
    @CurrentGuest() guest: AuthenticatedGuestContext,
    @Body(new ZodValidationPipe(guestOrderCreateSchema)) body: GuestOrderCreateInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.ordersService.submitGuestOrder(guest, body, idemKey, req.requestId);
  }

  @GuestAuth('ANY_VALID')
  @Get('guest/orders')
  @ApiOperation({ summary: 'List scoped guest orders (PROVISIONAL: own pending only; APPROVED: session history)' })
  getGuestOrders(@CurrentGuest() guest: AuthenticatedGuestContext, @Res({ passthrough: true }) res: HttpRes) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return this.ordersService.getGuestOrders(guest);
  }

  @GuestAuth('ANY_VALID')
  @Post('guest/orders/:id/withdraw')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Withdraw own PENDING guest order' })
  withdrawGuestOrder(
    @CurrentGuest() guest: AuthenticatedGuestContext,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(guestOrderWithdrawSchema)) body: GuestOrderWithdrawInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.ordersService.withdrawGuestOrder(guest, id, body, idemKey, req.requestId);
  }

  // -------------------------------------------------------------------------
  // Staff Menu, Order Inbox, Decision & Staff POS Endpoints
  // -------------------------------------------------------------------------

  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  @Get('staff/menu')
  @ApiOperation({ summary: 'Get active restaurant menu and tax policy for Staff POS' })
  getStaffMenu(@CurrentStaff() staff: StaffIdentityDto) {
    return this.ordersService.getStaffMenu(staff);
  }

  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  @Post('staff/sessions/:id/pos-quote')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Compute authoritative quotation for Staff POS order' })
  quoteStaffPosOrder(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(staffPosQuoteRequestSchema)) body: StaffPosQuoteRequestInput,
  ) {
    return this.ordersService.quoteStaffPosOrder(staff, id, body);
  }

  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  @Get('staff/orders')
  @ApiOperation({ summary: 'List restaurant orders and pending inbox count' })
  getStaffOrders(
    @CurrentStaff() staff: StaffIdentityDto,
    @Res({ passthrough: true }) res: HttpRes,
    @Query('status') status?: string,
    @Query('sessionId') sessionId?: string,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const parsedStatus = status ? (orderDecisionStatusSchema.parse(status) as OrderDecisionStatusDto) : undefined;
    return this.ordersService.getStaffOrders(staff, {
      status: parsedStatus,
      sessionId: sessionId || undefined,
    });
  }

  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  @Get('staff/orders/:id')
  @ApiOperation({ summary: 'Get staff order detail' })
  getStaffOrderDetail(@CurrentStaff() staff: StaffIdentityDto, @Param('id') id: string) {
    return this.ordersService.getStaffOrderDetail(staff, id);
  }

  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  @Post('staff/orders/:id/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Atomically accept PENDING order, create QUEUED kitchen tasks & draft bill items' })
  acceptStaffOrder(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(staffOrderAcceptSchema)) body: StaffOrderAcceptInput,
    @Req() req: HttpReq,
  ) {
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.ordersService.acceptStaffOrder(staff, id, body, idemKey, req.requestId);
  }

  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  @Post('staff/orders/:id/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject PENDING order with reason (zero kitchen tasks or bill items)' })
  rejectStaffOrder(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(staffOrderRejectSchema)) body: StaffOrderRejectInput,
    @Req() req: HttpReq,
  ) {
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.ordersService.rejectStaffOrder(staff, id, body, idemKey, req.requestId);
  }

  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  @Post('staff/sessions/:id/pos-orders')
  @ApiOperation({ summary: 'Staff POS atomic create-and-accept order for an OPEN dining session' })
  createStaffPosOrder(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(staffPosOrderCreateSchema)) body: StaffPosOrderCreateInput,
    @Req() req: HttpReq,
  ) {
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.ordersService.createStaffPosOrder(staff, id, body, idemKey, req.requestId);
  }

  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  @Post('staff/sessions/:id/pos-orders/reconcile')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Settle an unanswered Staff POS order' })
  reconcileStaffPosOrder(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Req() req: HttpReq,
  ) {
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.ordersService.reconcileStaffPosOrder(staff, id, idemKey);
  }

  @RequirePermissions(PERMISSIONS.ORDERS_CANCEL_QUEUED)
  @Post('staff/order-items/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel whole accepted unserved order line and record BillAdjustment' })
  cancelStaffOrderItem(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(cancelOrderItemSchema)) body: CancelOrderItemInput,
    @Req() req: HttpReq,
  ) {
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.ordersService.cancelOrderItem(staff, id, body, idemKey, req.requestId);
  }
}
