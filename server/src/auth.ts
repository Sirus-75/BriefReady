import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export interface AuthUser {
  id: string;
  name: string;
  role: 'freelancer' | 'guest';
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
if (isProd && !process.env.SESSION_SECRET?.trim()) {
  throw new Error('[SECURITY] SESSION_SECRET must be set in production.');
}
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() ||
  crypto.createHash('sha256').update('briefready-dev-only-secret').digest('hex');

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function sign(data: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
}

export function createSessionToken(user: AuthUser): string {
  const payload = {
    id: user.id,
    name: user.name,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const signature = sign(encoded);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): AuthUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = sign(encoded);

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(base64UrlDecode(encoded)) as {
      id?: string;
      name?: string;
      role?: 'freelancer' | 'guest';
      exp?: number;
    };
    if (!parsed.id || !parsed.name || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return {
      id: parsed.id,
      name: parsed.name,
      role: parsed.role === 'freelancer' ? 'freelancer' : 'guest',
    };
  } catch {
    return null;
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in as guest first.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const user = verifySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }
  req.user = user;
  next();
}
