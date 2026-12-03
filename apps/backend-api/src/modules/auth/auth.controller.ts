import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { UserRole, type AuthSession } from '@superapp/types';
import { AuthService, type AuthSessionWithRefresh } from './auth.service';
import {
  AllowUnrotatedPassword,
  CurrentUser,
  JwtAuthGuard,
  RateLimit,
  type AuthenticatedPrincipal,
} from './auth.guards';
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from './jwt.strategy';

export const CSRF_COOKIE_NAME = 'superapp_csrf_token';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  RegisterProviderDto,
  RegisterVendorDto,
  RequestEmailVerificationDto,
  RequestOtpDto,
  ResetPasswordDto,
  VerifyEmailDto,
  VerifyOtpDto,
} from './dto/auth.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private isSecureCookie() {
    return process.env.NODE_ENV === 'production';
  }

  private setSessionCookies(res: Response, session: AuthSessionWithRefresh): AuthSession {
    const secure = this.isSecureCookie();
    if (session.accessToken) {
      res.cookie(ACCESS_COOKIE_NAME, session.accessToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure,
        path: '/',
        maxAge: session.accessTtlMs,
      });
    }
    res.cookie(REFRESH_COOKIE_NAME, session.refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      path: '/',
      maxAge: session.refreshTtlMs,
    });
    res.cookie(CSRF_COOKIE_NAME, randomBytes(24).toString('hex'), {
      httpOnly: false,
      sameSite: 'lax',
      secure,
      path: '/',
      maxAge: session.refreshTtlMs,
    });

    return {
      user: session.user,
      sessionMode: 'cookie',
    };
  }

  private clearSessionCookies(res: Response) {
    const secure = this.isSecureCookie();
    res.clearCookie(ACCESS_COOKIE_NAME, { httpOnly: true, sameSite: 'lax', secure, path: '/' });
    res.clearCookie(REFRESH_COOKIE_NAME, { httpOnly: true, sameSite: 'lax', secure, path: '/' });
    res.clearCookie(CSRF_COOKIE_NAME, { httpOnly: false, sameSite: 'lax', secure, path: '/' });
  }

  @RateLimit({ windowSeconds: 60, maxRequests: 12, keyPrefix: 'auth-register' })
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.registerCustomer(dto, req);
    return {
      success: true,
      data: this.setSessionCookies(res, session),
      timestamp: new Date().toISOString(),
    };
  }

  @RateLimit({ windowSeconds: 60, maxRequests: 12, keyPrefix: 'auth-register' })
  @Post('customer/register')
  async registerCustomer(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.registerCustomer(dto, req);
    return {
      success: true,
      data: this.setSessionCookies(res, session),
      timestamp: new Date().toISOString(),
    };
  }

  @RateLimit({ windowSeconds: 60, maxRequests: 12, keyPrefix: 'auth-login' })
  @Post('customer/login')
  async loginCustomer(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.loginWithRoles(dto, [UserRole.CUSTOMER], req);
    return {
      success: true,
      data: this.setSessionCookies(res, session),
      timestamp: new Date().toISOString(),
    };
  }

  @RateLimit({ windowSeconds: 60, maxRequests: 12, keyPrefix: 'auth-register' })
  @Post('vendor/register')
  async registerVendor(
    @Body() dto: RegisterVendorDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.registerVendor(dto, req);
    return {
      success: true,
      data: this.setSessionCookies(res, session),
      timestamp: new Date().toISOString(),
    };
  }

  @RateLimit({ windowSeconds: 60, maxRequests: 12, keyPrefix: 'auth-login' })
  @Post('vendor/login')
  async loginVendor(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.loginWithRoles(dto, [UserRole.VENDOR], req);
    return {
      success: true,
      data: this.setSessionCookies(res, session),
      timestamp: new Date().toISOString(),
    };
  }

  @RateLimit({ windowSeconds: 60, maxRequests: 12, keyPrefix: 'auth-register' })
  @Post('provider/register')
  async registerProvider(
    @Body() dto: RegisterProviderDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.registerProvider(dto, req);
    return {
      success: true,
      data: this.setSessionCookies(res, session),
      timestamp: new Date().toISOString(),
    };
  }

  @RateLimit({ windowSeconds: 60, maxRequests: 12, keyPrefix: 'auth-login' })
  @Post('admin/login')
  async loginAdmin(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.loginWithRoles(
      dto,
      [UserRole.ADMIN, UserRole.SUPER_ADMIN],
      req,
    );
    return {
      success: true,
      data: this.setSessionCookies(res, session),
      timestamp: new Date().toISOString(),
    };
  }

  @RateLimit({ windowSeconds: 60, maxRequests: 8, keyPrefix: 'auth-super-admin-login' })
  @Post('super-admin/login')
  async loginSuperAdmin(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.loginWithRoles(dto, [UserRole.SUPER_ADMIN], req);
    return {
      success: true,
      data: this.setSessionCookies(res, session),
      timestamp: new Date().toISOString(),
    };
  }

  @RateLimit({ windowSeconds: 60, maxRequests: 12, keyPrefix: 'auth-login' })
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.loginWithRoles(dto, undefined, req);
    return {
      success: true,
      data: this.setSessionCookies(res, session),
      timestamp: new Date().toISOString(),
    };
  }

  @RateLimit({ windowSeconds: 60, maxRequests: 8, keyPrefix: 'auth-otp' })
  @Post('otp/request')
  async requestOtp(@Body() dto: RequestOtpDto) {
    return {
      success: true,
      data: await this.authService.requestOtp(dto),
      timestamp: new Date().toISOString(),
    };
  }

  @RateLimit({ windowSeconds: 60, maxRequests: 10, keyPrefix: 'auth-otp-verify' })
  @Post('otp/verify')
  async verifyOtp(
    @Body() dto: VerifyOtpDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.verifyOtp(dto, req);
    const publicSession = result.session
      ? this.setSessionCookies(res, result.session)
      : undefined;

    return {
      success: true,
      data: {
        verified: result.verified,
        identifier: result.identifier,
        purpose: result.purpose,
        hasAccount: result.hasAccount,
        ...(publicSession ? { session: publicSession } : {}),
      },
      timestamp: new Date().toISOString(),
    };
  }

  @RateLimit({ windowSeconds: 60, maxRequests: 8, keyPrefix: 'auth-email-verify' })
  @Post('email/request-verification')
  async requestEmailVerification(
    @Body() dto: RequestEmailVerificationDto,
    @Req() req: Request,
  ) {
    return {
      success: true,
      data: await this.authService.requestEmailVerification(dto.email, req),
      timestamp: new Date().toISOString(),
    };
  }

  @RateLimit({ windowSeconds: 60, maxRequests: 10, keyPrefix: 'auth-email-verify' })
  @Post('email/verify')
  async verifyEmail(@Body() dto: VerifyEmailDto, @Req() req: Request) {
    return {
      success: true,
      data: await this.authService.verifyEmail(dto, req),
      timestamp: new Date().toISOString(),
    };
  }

  @RateLimit({ windowSeconds: 60, maxRequests: 6, keyPrefix: 'auth-password-forgot' })
  @Post('password/forgot')
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    return {
      success: true,
      data: await this.authService.forgotPassword(dto, req),
      timestamp: new Date().toISOString(),
    };
  }

  @RateLimit({ windowSeconds: 60, maxRequests: 8, keyPrefix: 'auth-password-reset' })
  @Post('password/reset')
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const data = await this.authService.resetPassword(dto, req);
    this.clearSessionCookies(res);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @AllowUnrotatedPassword()
  @Post('password/change')
  async changePassword(
    @Body() dto: ChangePasswordDto,
    @CurrentUser() user: AuthenticatedPrincipal,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.authService.changePassword(user.userId, dto, req);
    return {
      success: true,
      data: this.setSessionCookies(res, session),
      timestamp: new Date().toISOString(),
    };
  }

  @Post('refresh')
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const session = await this.authService.refreshSession(dto, cookieToken, req);
    return {
      success: true,
      data: this.setSessionCookies(res, session),
      timestamp: new Date().toISOString(),
    };
  }

  @Post('logout')
  async logout(
    @Body() dto: RefreshTokenDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const data = await this.authService.logout(dto, cookieToken);
    this.clearSessionCookies(res);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @AllowUnrotatedPassword()
  @Post('logout-all')
  async logoutAll(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const data = await this.authService.logoutAll(user.userId, req);
    this.clearSessionCookies(res);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get('sessions')
  async listSessions(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.authService.listSessions(user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Delete('sessions/:id')
  async revokeSession(
    @Param('id') sessionId: string,
    @CurrentUser() user: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return {
      success: true,
      data: await this.authService.revokeSessionById(user.userId, sessionId, req),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @AllowUnrotatedPassword()
  @Get('me')
  async me(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.authService.getMe(user.userId),
      timestamp: new Date().toISOString(),
    };
  }
}
