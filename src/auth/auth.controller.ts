import { Body, Controller, Get, Header, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type AuthUserPayload,
} from '../common/decorators/current-user.decorator';
import {
  CheckRegisterLinkDto,
  LoginDto,
  RegisterDto,
  RegisterWithOtpDto,
  RequestOtpDto,
  ResetPasswordDto,
  SendEmailOtpDto,
  SendRegisterLinkDto,
  SendRegisterOtpDto,
  VerifyEmailOtpDto,
  VerifyOtpDto,
} from './auth.dto';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new account with email and/or phone' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @ApiOperation({ summary: 'Sign in using email or phone and password' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('request-otp')
  @ApiOperation({ summary: 'Request a 6-digit OTP for verification or password reset' })
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.authService.requestOtp(dto);
  }

  @Post('verify-otp')
  @ApiOperation({ summary: 'Verify OTP for email or phone' })
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto);
  }

  @Post('reset-password')
  @ApiOperation({ summary: 'Reset password using OTP' })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Post('email-otp/send')
  @ApiOperation({ summary: 'Send a free Email OTP via Supabase Auth' })
  sendEmailOtp(@Body() dto: SendEmailOtpDto) {
    return this.authService.sendEmailOtp(dto);
  }

  @Post('email-otp/verify')
  @ApiOperation({ summary: 'Verify Email OTP via Supabase Auth and sign in' })
  verifyEmailOtp(@Body() dto: VerifyEmailOtpDto) {
    return this.authService.verifyEmailOtp(dto);
  }

  @Post('register-otp/send')
  @ApiOperation({ summary: 'Send Email OTP before creating a new account' })
  sendRegisterOtp(@Body() dto: SendRegisterOtpDto) {
    return this.authService.sendRegisterOtp(dto);
  }

  @Post('register-with-otp')
  @ApiOperation({ summary: 'Verify Email OTP and create the new account' })
  registerWithOtp(@Body() dto: RegisterWithOtpDto) {
    return this.authService.registerWithOtp(dto);
  }

  @Post('register-link/send')
  @ApiOperation({ summary: 'Send email verification link via Supabase Auth' })
  sendRegisterLink(@Body() dto: SendRegisterLinkDto) {
    return this.authService.sendRegisterVerificationLink(dto);
  }

  @Post('register-link/check')
  @ApiOperation({ summary: 'Check if email verification link was clicked and finalize account' })
  checkRegisterLink(@Body() dto: CheckRegisterLinkDto) {
    return this.authService.checkRegisterVerificationLink(dto);
  }

  @Get('email-verified')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @ApiOperation({ summary: 'Browser confirmation page shown after clicking email link' })
  emailVerifiedPage(@Query('email') email?: string): string {
    this.authService.markTestLinkVerified(email);
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Email Verified - ProjectX</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #ffffff; color: #1c1c1e; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; }
    .card { max-width: 400px; width: 100%; text-align: center; padding: 32px 24px; border: 1px solid #e5e5ea; border-radius: 16px; }
    .badge { width: 56px; height: 56px; border-radius: 50%; background: #ecfdf5; color: #15803d; display: inline-flex; align-items: center; justify-content: center; font-size: 28px; margin-bottom: 16px; }
    h1 { font-size: 22px; margin: 0 0 8px; }
    p { color: #48484a; font-size: 15px; line-height: 1.5; margin: 0; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">&#10003;</div>
    <h1>Email Verified Successfully</h1>
    <p>Your email address is confirmed. You can now return to the <strong>ProjectX</strong> app — your account will finish setting up automatically.</p>
  </div>
</body>
</html>`;
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Fetch authenticated user bundle and completion score' })
  getMe(@CurrentUser() user: AuthUserPayload) {
    return this.authService.buildUserBundle(user.userId);
  }
}
