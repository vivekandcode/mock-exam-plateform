import jwt, { type JwtPayload } from 'jsonwebtoken';
import type { UserRole } from '@mock-exam/shared-types';
import { env } from '../config/env.js';

export interface TokenPayload extends JwtPayload {
  sub: string;
  role: UserRole;
  type: 'access' | 'refresh';
}

function getAccessSecret(): string {
  if (!env.JWT_ACCESS_SECRET) {
    throw new Error('JWT_ACCESS_SECRET is not configured.');
  }
  return env.JWT_ACCESS_SECRET;
}

function getRefreshSecret(): string {
  if (!env.JWT_REFRESH_SECRET) {
    throw new Error('JWT_REFRESH_SECRET is not configured.');
  }
  return env.JWT_REFRESH_SECRET;
}

export function signAccessToken(userId: string, role: UserRole): string {
  return jwt.sign({ sub: userId, role, type: 'access' }, getAccessSecret(), {
    expiresIn: '15m',
  });
}

export function signRefreshToken(userId: string, role: UserRole): string {
  return jwt.sign({ sub: userId, role, type: 'refresh' }, getRefreshSecret(), {
    expiresIn: '7d',
  });
}

export function verifyAccessToken(token: string): TokenPayload {
  const payload = jwt.verify(token, getAccessSecret()) as TokenPayload;
  if (payload.type !== 'access' || typeof payload.sub !== 'string') {
    throw new Error('Invalid access token');
  }
  return payload;
}

export function verifyRefreshToken(token: string): TokenPayload {
  const payload = jwt.verify(token, getRefreshSecret()) as TokenPayload;
  if (payload.type !== 'refresh' || typeof payload.sub !== 'string') {
    throw new Error('Invalid refresh token');
  }
  return payload;
}
