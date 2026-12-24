import { randomBytes, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { Role } from "@scaffold/shared";
import type { SessionRow, Store, UserRow } from "../store";

export const SESSION_COOKIE = "sid";
export const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
export const CSRF_HEADER = "x-csrf-token";

declare module "express-serve-static-core" {
  interface Request {
    auth?: { session: SessionRow; user: UserRow };
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
} as const;

export function newToken(): string {
  return randomBytes(32).toString("hex");
}

export function csrfMatches(expected: string, given: unknown): boolean {
  if (typeof given !== "string") return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Loads the session named by the cookie, enforcing the 30 minute idle timeout (sliding). */
export function loadSession(store: Store): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    const sid = req.cookies?.[SESSION_COOKIE];
    if (typeof sid !== "string" || !sid) return next();
    const session = await store.getSession(sid);
    if (!session) return next();
    const now = Date.now();
    const user = session.expiresAt.getTime() > now ? await store.findUserById(session.userId) : undefined;
    if (!user || !user.active) {
      await store.deleteSession(sid);
      res.clearCookie(SESSION_COOKIE, sessionCookieOptions);
      return next();
    }
    await store.touchSession(sid, new Date(now + IDLE_TIMEOUT_MS));
    req.auth = { session, user };
    next();
  };
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * 401 when not signed in, 403 when the role is wrong or the CSRF token is missing on a
 * mutating call. With no roles it only requires a signed-in user.
 */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, res, next) => {
    if (!req.auth) {
      res.status(401).json({ error: "Sign in required" });
      return;
    }
    if (roles.length > 0 && !roles.includes(req.auth.user.role)) {
      res.status(403).json({ error: "You do not have access" });
      return;
    }
    if (!SAFE_METHODS.has(req.method) && !csrfMatches(req.auth.session.csrfToken, req.get(CSRF_HEADER))) {
      res.status(403).json({ error: "Invalid CSRF token" });
      return;
    }
    next();
  };
}
