import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Post, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  closeSessionSchema,
  guestBootstrapSchema,
  guestClaimSchema,
  guestRecoverSchema,
  guestReplacementRequestSchema,
  markTableCleanSchema,
  openDiningSessionSchema,
  staffGuestVerificationSchema,
  staffRevokeGuestSchema,
  type CloseSessionInput,
  type GuestBootstrapInput,
  type GuestClaimInput,
  type GuestClaimResponseDto,
  type GuestRecoverInput,
  type GuestReplacementRequestInput,
  type GuestSessionStatusDto,
  type MarkTableCleanInput,
  type OpenDiningSessionInput,
  type StaffGuestVerificationInput,
  type StaffIdentityDto,
  type StaffRevokeGuestInput,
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
import { SessionsService } from './sessions.service.js';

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

@ApiTags('sessions-and-guest')
@Controller()
export class SessionsController {
  constructor(@Inject(SessionsService) private readonly sessionsService: SessionsService) {}

  // -------------------------------------------------------------------------
  // Staff Floor & Dining Session Endpoints
  // -------------------------------------------------------------------------

  @Get('staff/floor')
  @RequirePermissions(PERMISSIONS.SESSIONS_OPEN)
  @ApiOperation({ summary: 'Get live restaurant floor tables, active sessions, and waiter list' })
  getFloor(@CurrentStaff() staff: StaffIdentityDto) {
    return this.sessionsService.getStaffFloor(staff);
  }

  @Post('staff/sessions')
  @RequirePermissions(PERMISSIONS.SESSIONS_OPEN)
  @ApiOperation({ summary: 'Activate a dining session on an available table' })
  async openSession(
    @CurrentStaff() staff: StaffIdentityDto,
    @Body(new ZodValidationPipe(openDiningSessionSchema)) body: OpenDiningSessionInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes & { status(code: number): void },
  ) {
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    const result = await this.sessionsService.openSession(staff, body, idemKey, req.requestId);
    res.status(result.status);
    return result.body;
  }

  @Get('staff/sessions/:id')
  @RequirePermissions(PERMISSIONS.SESSIONS_OPEN)
  @ApiOperation({ summary: 'Get dining session detail and guest verification status' })
  getSessionDetail(@CurrentStaff() staff: StaffIdentityDto, @Param('id') id: string) {
    return this.sessionsService.getSessionDetail(staff, id);
  }

  @Post('staff/sessions/:id/approve-guest')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  @ApiOperation({ summary: 'Authorize first-browser promotion after physical verification' })
  approveGuest(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(staffGuestVerificationSchema)) body: StaffGuestVerificationInput,
  ) {
    return this.sessionsService.authorizeGuestApproval(staff, id, body, 'FIRST_APPROVAL');
  }

  @Post('staff/sessions/:id/replace-guest')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  @ApiOperation({ summary: 'Explicitly authorize replacement of existing approved guest browser' })
  replaceGuest(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(staffGuestVerificationSchema)) body: StaffGuestVerificationInput,
  ) {
    return this.sessionsService.authorizeGuestApproval(staff, id, body, 'REPLACEMENT');
  }

  @Post('staff/sessions/:id/revoke-guest')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.ORDERS_CONFIRM)
  @ApiOperation({ summary: 'Revoke an active guest credential' })
  revokeGuest(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(staffRevokeGuestSchema)) body: StaffRevokeGuestInput,
  ) {
    return this.sessionsService.revokeGuestCredential(staff, id, body);
  }

  @Post('staff/sessions/:id/close')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.SESSIONS_CLOSE)
  @ApiOperation({ summary: 'Close a dining session after confirmed guest departure and move table to CLEANING' })
  closeSession(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(closeSessionSchema)) body: CloseSessionInput,
    @Req() req: HttpReq,
  ) {
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.sessionsService.closeSession(staff, id, body, idemKey, req.requestId);
  }

  @Post('staff/tables/:id/mark-clean')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.TABLES_MARK_CLEAN)
  @ApiOperation({ summary: 'Mark a CLEANING table as AVAILABLE for the next dining party' })
  markTableClean(
    @CurrentStaff() staff: StaffIdentityDto,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(markTableCleanSchema)) body: MarkTableCleanInput,
    @Req() req: HttpReq,
  ) {
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    return this.sessionsService.markTableClean(staff, id, body, idemKey, req.requestId);
  }

  // -------------------------------------------------------------------------
  // Public QR & Menu Browsing Endpoints
  // -------------------------------------------------------------------------

  @Public()
  @Get('guest/tables/:qrId')
  @ApiOperation({ summary: 'Resolve permanent table QR locator (public, no private session data)' })
  resolveTable(@Param('qrId') qrId: string, @Res({ passthrough: true }) res: HttpRes) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return this.sessionsService.resolvePublicTable(qrId);
  }

  @Public()
  @Get('guest/menu')
  @ApiOperation({ summary: 'Get public restaurant menu for a valid table QR' })
  getPublicMenu(@Query('qrId') qrId: string, @Res({ passthrough: true }) res: HttpRes) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return this.sessionsService.getPublicMenu(qrId ?? '');
  }

  // -------------------------------------------------------------------------
  // Guest Bootstrap, Replacement, Status, Promotion & Recovery
  // -------------------------------------------------------------------------

  @Public()
  @Post('guest/sessions/bootstrap')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Issue unprivileged browser-bound guest bootstrap cookie' })
  async bootstrap(
    @Body(new ZodValidationPipe(guestBootstrapSchema)) body: GuestBootstrapInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    const ip = req.ip ?? req.socket?.remoteAddress ?? '127.0.0.1';
    const result = await this.sessionsService.bootstrapGuest(body, ip);
    const isProd = process.env.NODE_ENV === 'production';
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.cookie(GUEST_BOOTSTRAP_COOKIE, result.rawBootstrapToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 60 * 1000,
    });
    res.cookie(GUEST_CSRF_COOKIE, result.rawCsrfToken, {
      httpOnly: false,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 60 * 1000,
    });
    return {
      observedSessionId: result.observedSessionId,
      csrfToken: result.rawCsrfToken,
    };
  }

  @Public()
  @Post('guest/sessions/claim')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Start Ordering: make this browser the one ordering device of the open visit' })
  async claim(
    @Body(new ZodValidationPipe(guestClaimSchema)) body: GuestClaimInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ): Promise<GuestClaimResponseDto> {
    const cookies = parseCookieHeader(typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined);
    const result = await this.sessionsService.claimGuestSession(body, {
      rawBootstrapToken: cookies[GUEST_BOOTSTRAP_COOKIE],
      rawGuestToken: cookies[GUEST_SESSION_COOKIE],
      csrfHeader: typeof req.headers['x-csrf-token'] === 'string' ? req.headers['x-csrf-token'] : '',
      ip: req.ip ?? req.socket?.remoteAddress ?? '127.0.0.1',
      requestId: req.requestId,
    });
    setGuestCookies(res, result.rawToken, result.rawCsrfToken, result.expiresAt.getTime() - Date.now());
    return {
      status: 'APPROVED',
      expiresAt: result.expiresAt.toISOString(),
      sessionStatus: 'OPEN',
      observedSessionId: body.observedSessionId,
      csrfToken: result.rawCsrfToken,
    };
  }

  @Public()
  @Post('guest/sessions/replacement-request')
  @ApiOperation({ summary: 'Request staff-assisted device replacement when an approved browser exists' })
  async requestReplacement(
    @Body(new ZodValidationPipe(guestReplacementRequestSchema)) body: GuestReplacementRequestInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    const ip = req.ip ?? req.socket?.remoteAddress ?? '127.0.0.1';
    const cookies = parseCookieHeader(typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined);
    const csrfHeader = typeof req.headers['x-csrf-token'] === 'string' ? req.headers['x-csrf-token'] : '';
    const idemKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    const result = await this.sessionsService.requestReplacement(
      body,
      cookies[GUEST_BOOTSTRAP_COOKIE],
      csrfHeader,
      ip,
      idemKey,
    );
    setGuestCookies(res, result.rawToken, result.rawCsrfToken, 15 * 60 * 1000);
    return {
      credentialId: result.credentialId,
      correlationRef: result.correlationRef,
      expiresAt: result.expiresAt,
      observedSessionId: result.observedSessionId,
      csrfToken: result.rawCsrfToken,
    };
  }

  @GuestAuth('ANY_VALID')
  @Get('guest/session')
  @ApiOperation({ summary: 'Get authenticated guest credential and verification status' })
  getGuestSession(@CurrentGuest() guest: AuthenticatedGuestContext, @Req() req: HttpReq, @Res({ passthrough: true }) res: HttpRes): GuestSessionStatusDto {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const cookies = parseCookieHeader(typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined);
    return {
      status: guest.status,
      correlationRef: guest.correlationRef,
      isReplacement: guest.isReplacement,
      promotionReady: guest.promotionReady,
      expiresAt: guest.expiresAt.toISOString(),
      sessionStatus: guest.sessionStatus,
      observedSessionId: guest.sessionId,
      csrfToken: cookies[GUEST_CSRF_COOKIE] ?? '',
    };
  }

  @GuestAuth('PROVISIONAL')
  @Post('guest/session/promote')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Browser-bound exchange of promoted provisional token for rotated approved credential' })
  async promote(@CurrentGuest() guest: AuthenticatedGuestContext, @Res({ passthrough: true }) res: HttpRes) {
    const result = await this.sessionsService.promoteGuestCredential(guest);
    setGuestCookies(res, result.rawToken, result.rawCsrfToken, result.expiresAt.getTime() - Date.now());
    return {
      status: 'APPROVED',
      expiresAt: result.expiresAt.toISOString(),
      sessionStatus: result.sessionStatus,
      observedSessionId: guest.sessionId,
      csrfToken: result.rawCsrfToken,
    };
  }

  @Public()
  @Post('guest/session/recover')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Browser-bound recovery if Set-Cookie response was lost' })
  async recover(
    @Body(new ZodValidationPipe(guestRecoverSchema)) body: GuestRecoverInput,
    @Req() req: HttpReq,
    @Res({ passthrough: true }) res: HttpRes,
  ) {
    const ip = req.ip ?? req.socket?.remoteAddress ?? '127.0.0.1';
    const cookies = parseCookieHeader(typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined);
    const csrfHeader = typeof req.headers['x-csrf-token'] === 'string' ? req.headers['x-csrf-token'] : '';
    const result = await this.sessionsService.recoverGuestCredential(
      body,
      cookies[GUEST_BOOTSTRAP_COOKIE],
      csrfHeader,
      ip,
    );
    setGuestCookies(res, result.rawToken, result.rawCsrfToken, result.expiresAt.getTime() - Date.now());
    return {
      status: result.status,
      expiresAt: result.expiresAt.toISOString(),
      observedSessionId: body.observedSessionId,
      csrfToken: result.rawCsrfToken,
    };
  }
}
