import { ConflictException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AccessLevel, Prisma } from '@prisma/client';
import { randomBytes, createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { hashPasswordAsync, verifyPassword } from '../common/password';
import { AuthUser, CurrentUser, SessionClaims, userFields } from './auth.types';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';
import { CreateInvitationDto } from './dto/create-invitation.dto';
import { LoginDto } from './dto/login.dto';

const sessionFields = { ...userFields, sessionVersion: true } as const;
const delegationFields = { editDelegationEnabled: true } as const;
const invitationLifetime = 7 * 24 * 60 * 60 * 1000;

function invitationHash(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService) {}

  private async currentUser({ id, email, displayName, role, accessLevel }: AuthUser): Promise<CurrentUser> {
    const admin = role === 'ADMIN';
    const edit = admin || (accessLevel === 'EDIT' && await this.delegationEnabled());
    return {
      id, email, displayName, role, accessLevel,
      effectivePermissions: { read: true, write: admin || accessLevel !== 'READ', edit }
    };
  }

  private async delegationEnabled(database: Prisma.TransactionClient = this.prisma) {
    const setting = await database.setting.findUnique({ where: { id: 'global' }, select: delegationFields });
    return setting?.editDelegationEnabled ?? false;
  }

  private async startSession(user: AuthUser & { sessionVersion: number }) {
    const token = await this.jwt.signAsync({ sub: user.id, sessionVersion: user.sessionVersion });
    return { token, user: await this.currentUser(user) };
  }

  private async verifySession(token: unknown): Promise<SessionClaims | null> {
    if (typeof token !== 'string' || !token) return null;
    try {
      const claims = await this.jwt.verifyAsync<SessionClaims>(token);
      if (typeof claims.sub !== 'string' || !claims.sub || !Number.isInteger(claims.exp) ||
          !Number.isSafeInteger(claims.sessionVersion) || claims.sessionVersion < 0) return null;
      return claims;
    } catch {
      return null;
    }
  }

  async authenticate(token: unknown) {
    const claims = await this.verifySession(token);
    if (!claims) throw new UnauthorizedException('请先登录');
    const user = await this.prisma.user.findUnique({ where: { id: claims.sub }, select: sessionFields });
    if (!user || user.sessionVersion !== claims.sessionVersion) throw new UnauthorizedException('登录已失效');
    return this.currentUser(user);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      select: { ...sessionFields, passwordHash: true }
    });
    const valid = await verifyPassword(dto.password, user?.passwordHash);
    if (!user || !valid) throw new UnauthorizedException('邮箱或密码不正确');
    return this.startSession(user);
  }

  async logout(token: unknown) {
    const claims = await this.verifySession(token);
    if (!claims) return;
    await this.prisma.user.updateMany({
      where: { id: claims.sub, sessionVersion: claims.sessionVersion },
      data: { sessionVersion: { increment: 1 } }
    });
  }

  async createInvitation(dto: CreateInvitationDto, admin: AuthUser) {
    const email = dto.email.trim().toLowerCase();
    const token = randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + invitationLifetime);
    try {
      await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.findUnique({ where: { email }, select: { id: true } });
        if (user) throw new ConflictException('该邮箱已注册，请直接调整账号权限');
        const pending = await tx.invitation.findFirst({
          where: { email, usedAt: null, expiresAt: { gt: new Date() } }, select: { id: true }
        });
        if (pending) throw new ConflictException('该邮箱已有待用邀请');
        await tx.invitation.create({ data: { email, tokenHash: invitationHash(token), expiresAt, createdById: admin.id } });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('邀请状态发生变化，请刷新后重试');
      }
      throw error;
    }
    return { token, email, expiresAt };
  }

  async acceptInvitation(dto: AcceptInvitationDto) {
    const tokenHash = invitationHash(dto.token);
    const invitation = await this.prisma.invitation.findUnique({
      where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } }, select: { id: true, email: true }
    });
    if (!invitation) throw new NotFoundException('邀请码无效或已过期');
    const passwordHash = await hashPasswordAsync(dto.password);
    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const now = new Date();
        const claimed = await tx.invitation.updateMany({
          where: { id: invitation.id, tokenHash, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now }
        });
        if (!claimed.count) throw new NotFoundException('邀请码无效或已过期');
        return tx.user.create({
          data: { email: invitation.email, displayName: dto.displayName.trim(), passwordHash, accessLevel: 'WRITE' },
          select: sessionFields
        });
      });
      return this.startSession(user);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('该邮箱已经注册');
      }
      throw error;
    }
  }

  async management() {
    const [users, editDelegationEnabled, invitations] = await Promise.all([
      this.prisma.user.findMany({ select: userFields, orderBy: { createdAt: 'asc' } }),
      this.delegationEnabled(),
      this.prisma.invitation.findMany({
        where: { usedAt: null, expiresAt: { gt: new Date() } },
        select: { id: true, email: true, expiresAt: true }, orderBy: { createdAt: 'desc' }
      })
    ]);
    return { users, editDelegationEnabled, invitations };
  }

  async revokeInvitation(id: string) {
    const removed = await this.prisma.invitation.deleteMany({
      where: { id, usedAt: null, expiresAt: { gt: new Date() } }
    });
    if (!removed.count) throw new NotFoundException('找不到待用邀请');
    return { ok: true };
  }

  updateDelegation(enabled: boolean) {
    return this.prisma.setting.upsert({
      where: { id: 'global' }, create: { id: 'global', editDelegationEnabled: enabled },
      update: { editDelegationEnabled: enabled }, select: delegationFields
    });
  }

  async updateAccess(id: string, accessLevel: AccessLevel) {
    if (accessLevel === 'EDIT' && !await this.delegationEnabled()) {
      throw new ForbiddenException('请先开启编辑权限下放');
    }
    try {
      return await this.prisma.user.update({
        where: { id, role: 'MEMBER' }, data: { accessLevel }, select: userFields
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException('找不到可调整权限的普通账号');
      }
      throw error;
    }
  }
}
