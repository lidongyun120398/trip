import type { User } from '@prisma/client';
import type { Request } from 'express';

export const SESSION_COOKIE = 'access_token';
export const SESSION_TTL_SECONDS = 2 * 60 * 60;

export const userFields = {
  id: true, email: true, displayName: true, role: true, accessLevel: true
} as const;

export type AuthUser = Pick<User, keyof typeof userFields>;
export type CurrentUser = AuthUser & {
  effectivePermissions: { read: boolean; write: boolean; edit: boolean };
};
export type SessionClaims = { sub: string; sessionVersion: number; exp: number };
export type RequestWithUser = Request & { user?: CurrentUser };
