import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Response } from 'express';
import { AuthService } from './auth.service';
import { CurrentUser, RequestWithUser, SESSION_COOKIE, SESSION_TTL_SECONDS } from './auth.types';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';
import { CreateInvitationDto } from './dto/create-invitation.dto';
import { LoginDto } from './dto/login.dto';
import { UpdateAccessDto, UpdateDelegationDto } from './dto/management.dto';
import { AdminGuard } from './guards/admin.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  private readonly cookieOptions: CookieOptions;

  constructor(private readonly auth: AuthService, config: ConfigService) {
    this.cookieOptions = {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.get<string>('COOKIE_SECURE') === 'true',
      path: '/'
    };
  }

  private startSession(response: Response, session: { token: string; user: CurrentUser }) {
    response.cookie(SESSION_COOKIE, session.token, { ...this.cookieOptions, maxAge: SESSION_TTL_SECONDS * 1000 });
    return session.user;
  }

  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) response: Response) {
    return this.startSession(response, await this.auth.login(dto));
  }

  @Post('invitations/accept')
  async accept(@Body() dto: AcceptInvitationDto, @Res({ passthrough: true }) response: Response) {
    return this.startSession(response, await this.auth.acceptInvitation(dto));
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@Req() request: RequestWithUser, @Res({ passthrough: true }) response: Response) {
    await this.auth.logout(request.cookies?.[SESSION_COOKIE]);
    response.clearCookie(SESSION_COOKIE, this.cookieOptions);
    return { ok: true };
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@Req() request: RequestWithUser) {
    return request.user!;
  }

  @UseGuards(JwtAuthGuard, AdminGuard)
  @Post('invitations')
  invite(@Body() dto: CreateInvitationDto, @Req() request: RequestWithUser) {
    return this.auth.createInvitation(dto, request.user!);
  }

  @UseGuards(JwtAuthGuard, AdminGuard)
  @Get('management')
  management() {
    return this.auth.management();
  }

  @UseGuards(JwtAuthGuard, AdminGuard)
  @Delete('invitations/:id')
  revoke(@Param('id') id: string) {
    return this.auth.revokeInvitation(id);
  }

  @UseGuards(JwtAuthGuard, AdminGuard)
  @Patch('delegation')
  delegation(@Body() dto: UpdateDelegationDto) {
    return this.auth.updateDelegation(dto.enabled);
  }

  @UseGuards(JwtAuthGuard, AdminGuard)
  @Patch('users/:id')
  access(@Param('id') id: string, @Body() dto: UpdateAccessDto) {
    return this.auth.updateAccess(id, dto.accessLevel);
  }
}
