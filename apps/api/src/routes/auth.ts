import { hashPassword, verifyPassword } from "@scaffold/db/password";
import { changePasswordSchema, loginSchema, toFieldErrors } from "@scaffold/shared";
import { Router } from "express";
import { audit } from "../audit";
import { IDLE_TIMEOUT_MS, newToken, requireRole, SESSION_COOKIE, sessionCookieOptions } from "../middleware/auth";
import type { Store } from "../store";

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_MS = 15 * 60 * 1000;

// Verified when the email is unknown so a miss takes as long as a hit.
const dummyHash = hashPassword("not-a-real-password");

export function createAuthRouter(store: Store) {
  const router = Router();

  router.post("/login", async (req, res) => {
    const parsed = loginSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(422).json({ errors: toFieldErrors(parsed.error) });
      return;
    }
    const { email, password } = parsed.data;
    const now = Date.now();
    const user = await store.findUserByEmail(email);
    const target = user ? `user:${user.id}` : null;

    if (user?.lockedUntil && user.lockedUntil.getTime() > now) {
      await audit(store, "sign_in_failed", user.id, target);
      res.status(429).json({ error: "Too many failed attempts. Try again later." });
      return;
    }

    const ok = await verifyPassword(password, user ? user.passwordHash : await dummyHash);
    if (!user || !ok || !user.active) {
      if (user) {
        const expired = user.lockedUntil !== null && user.lockedUntil.getTime() <= now;
        const attempts = (expired ? 0 : user.failedAttempts) + 1;
        const lock = attempts >= MAX_FAILED_ATTEMPTS;
        await store.updateUser(user.id, {
          failedAttempts: lock ? 0 : attempts,
          lockedUntil: lock ? new Date(now + LOCKOUT_MS) : null,
        });
      }
      await audit(store, "sign_in_failed", user?.id ?? null, target);
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const previous = req.cookies?.[SESSION_COOKIE];
    if (typeof previous === "string" && previous) await store.deleteSession(previous);
    await store.updateUser(user.id, { failedAttempts: 0, lockedUntil: null });
    const sid = newToken();
    const csrfToken = newToken();
    await store.createSession({ sid, userId: user.id, csrfToken, expiresAt: new Date(now + IDLE_TIMEOUT_MS) });
    await audit(store, "sign_in", user.id, target);
    res.cookie(SESSION_COOKIE, sid, sessionCookieOptions);
    res.json({ role: user.role, mustChangePassword: user.mustChangePassword, csrfToken });
  });

  router.post("/logout", requireRole(), async (req, res) => {
    await store.deleteSession(req.auth!.session.sid);
    res.clearCookie(SESSION_COOKIE, sessionCookieOptions);
    res.status(204).end();
  });

  router.get("/me", requireRole(), (req, res) => {
    const { user, session } = req.auth!;
    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
      csrfToken: session.csrfToken,
    });
  });

  router.post("/change-password", requireRole(), async (req, res) => {
    const parsed = changePasswordSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(422).json({ errors: toFieldErrors(parsed.error) });
      return;
    }
    const { user } = req.auth!;
    if (!(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
      res.status(422).json({ errors: { currentPassword: "Current password is incorrect" } });
      return;
    }
    await store.updateUser(user.id, {
      passwordHash: await hashPassword(parsed.data.newPassword),
      mustChangePassword: false,
    });
    await audit(store, "account_changed", user.id, `user:${user.id}`);
    res.status(204).end();
  });

  return router;
}
