import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Post, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { staffLoginSchema, type AuthSessionResponse, type StaffLoginInput } from '@dineflow/contracts';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { parseCookieHeader, STAFF_CSRF_COOKIE, STAFF_SESSION_COOKIE } from './auth.constants.js';
import { AuthService } from './auth.service.js';
import { AuthenticatedOnly, Public, type AuthenticatedStaffContext } from './decorators/decorators.js';

interface StaffHttpResponse {
  setHeader(name: string, value: string): void;
  cookie(
    name: string,
    val: string,
    options: { httpOnly: boolean; secure: boolean; sameSite: 'lax'; path: string; maxAge: number },
  ): void;
  clearCookie(
    name: string,
    options: { httpOnly: boolean; secure: boolean; sameSite: 'lax'; path: string },
  ): void;
}

interface StaffHttpRequest {
  headers: Record<string, string | string[] | undefined>;
  ip?: string;
  socket?: { remoteAddress?: string };
  requestId?: string;
  staffAuth?: AuthenticatedStaffContext;
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Staff sign-in with email/login and password' })
  @ApiResponse({ status: 200, description: 'Authenticated session issued' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({ status: 429, description: 'Rate limited' })
  async login(
    @Body(new ZodValidationPipe(staffLoginSchema)) body: StaffLoginInput,
    @Req() req: StaffHttpRequest,
    @Res({ passthrough: true }) res: StaffHttpResponse,
  ): Promise<AuthSessionResponse> {
    const ip = req.ip ?? req.socket?.remoteAddress ?? '127.0.0.1';
    const result = await this.authService.login(body.login, body.password, ip, req.requestId);
    const isProd = process.env.NODE_ENV === 'production';

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');

    res.cookie(STAFF_SESSION_COOKIE, result.rawToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: result.maxAgeSeconds * 1000,
    });

    res.cookie(STAFF_CSRF_COOKIE, result.rawCsrfToken, {
      httpOnly: false,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: result.maxAgeSeconds * 1000,
    });

    return {
      user: result.identity,
      csrfToken: result.rawCsrfToken,
      sessionExpiresAt: result.expiresAt.toISOString(),
    };
  }

  @AuthenticatedOnly()
  @Get('me')
  @ApiOperation({ summary: 'Get current authenticated staff identity and permissions' })
  @ApiResponse({ status: 200, description: 'Authenticated identity' })
  @ApiResponse({ status: 401, description: 'Unauthenticated or expired session' })
  me(@Req() req: StaffHttpRequest, @Res({ passthrough: true }) res: StaffHttpResponse): AuthSessionResponse {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    const authCtx = req.staffAuth!;
    const cookies = parseCookieHeader(typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined);
    const csrfCookie = cookies[STAFF_CSRF_COOKIE] ?? '';

    return {
      user: authCtx.identity,
      csrfToken: csrfCookie,
      sessionExpiresAt: authCtx.expiresAt.toISOString(),
    };
  }

  @AuthenticatedOnly()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke current staff session and clear cookies' })
  @ApiResponse({ status: 204, description: 'Signed out' })
  async logout(@Req() req: StaffHttpRequest, @Res({ passthrough: true }) res: StaffHttpResponse): Promise<void> {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    const authCtx = req.staffAuth!;
    await this.authService.logout(
      authCtx.sessionId,
      authCtx.identity.id,
      authCtx.identity.restaurantId,
      req.requestId,
    );

    const isProd = process.env.NODE_ENV === 'production';
    res.clearCookie(STAFF_SESSION_COOKIE, { path: '/', httpOnly: true, secure: isProd, sameSite: 'lax' });
    res.clearCookie(STAFF_CSRF_COOKIE, { path: '/', httpOnly: false, secure: isProd, sameSite: 'lax' });
  }
}
