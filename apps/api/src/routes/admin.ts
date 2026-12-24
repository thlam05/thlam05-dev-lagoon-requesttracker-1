import { randomBytes } from "node:crypto";
import { hashPassword } from "@scaffold/db/password";
import {
  officerInputSchema,
  officerPatchSchema,
  toFieldErrors,
  type DashboardCounts,
  type Officer,
} from "@scaffold/shared";
import { Router } from "express";
import { audit } from "../audit";
import { requireRole } from "../middleware/auth";
import type { Store, UserRow } from "../store";

const TEMP_PASSWORD_BYTES = 18; // 24 base64url characters

export function newTemporaryPassword(): string {
  return randomBytes(TEMP_PASSWORD_BYTES).toString("base64url");
}

function toOfficer(u: UserRow): Officer {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    active: u.active,
    mustChangePassword: u.mustChangePassword,
    createdAt: u.createdAt.toISOString(),
  };
}

export function createAdminRouter(store: Store) {
  const router = Router();
  router.use(requireRole("administrator"));

  async function findOfficer(idParam: string, anyRole = false): Promise<UserRow | undefined> {
    const id = Number(idParam);
    if (!Number.isInteger(id)) return undefined;
    const user = await store.findUserById(id);
    return anyRole || user?.role === "officer" ? user : undefined;
  }

  router.get("/dashboard", async (_req, res) => {
    const by = await store.countRequestsByStatus();
    const counts: DashboardCounts = {
      new: by.new ?? 0,
      in_progress: by.in_progress ?? 0,
      answered: by.answered ?? 0,
      closed: by.closed ?? 0,
      total: 0,
    };
    counts.total = counts.new + counts.in_progress + counts.answered + counts.closed;
    res.json(counts);
  });

  router.get("/officers", async (_req, res) => {
    const rows = await store.listUsersByRole("officer");
    res.json(rows.map(toOfficer));
  });

  router.post("/officers", async (req, res) => {
    const parsed = officerInputSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(422).json({ errors: toFieldErrors(parsed.error) });
      return;
    }
    if (await store.findUserByEmail(parsed.data.email)) {
      res.status(422).json({ errors: { email: "An account with this email already exists" } });
      return;
    }
    const temporaryPassword = newTemporaryPassword();
    const created = await store.createUser({
      ...parsed.data,
      role: "officer",
      passwordHash: await hashPassword(temporaryPassword),
      mustChangePassword: true,
    });
    await audit(store, "account_created", req.auth!.user.id, `user:${created.id}`);
    res.status(201).json({ officer: toOfficer(created), temporaryPassword });
  });

  router.patch("/officers/:id", async (req, res) => {
    const target = await findOfficer(req.params.id!);
    if (!target) {
      res.status(404).json({ error: "Officer not found" });
      return;
    }
    const parsed = officerPatchSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(422).json({ errors: toFieldErrors(parsed.error) });
      return;
    }
    if (parsed.data.email && parsed.data.email !== target.email) {
      if (await store.findUserByEmail(parsed.data.email)) {
        res.status(422).json({ errors: { email: "An account with this email already exists" } });
        return;
      }
    }
    await store.updateUser(target.id, parsed.data);
    await audit(store, "account_changed", req.auth!.user.id, `user:${target.id}`);
    res.json(toOfficer((await store.findUserById(target.id))!));
  });

  router.post("/officers/:id/reset-password", async (req, res) => {
    const target = await findOfficer(req.params.id!);
    if (!target) {
      res.status(404).json({ error: "Officer not found" });
      return;
    }
    const temporaryPassword = newTemporaryPassword();
    await store.updateUser(target.id, {
      passwordHash: await hashPassword(temporaryPassword),
      mustChangePassword: true,
      failedAttempts: 0,
      lockedUntil: null,
    });
    await audit(store, "account_changed", req.auth!.user.id, `user:${target.id}`);
    res.json({ officer: toOfficer((await store.findUserById(target.id))!), temporaryPassword });
  });

  router.post("/officers/:id/deactivate", async (req, res) => {
    const target = await findOfficer(req.params.id!, true);
    if (!target) {
      res.status(404).json({ error: "Officer not found" });
      return;
    }
    if (target.id === req.auth!.user.id) {
      res.status(422).json({ error: "You cannot deactivate your own account" });
      return;
    }
    await store.updateUser(target.id, { active: false });
    await audit(store, "account_deactivated", req.auth!.user.id, `user:${target.id}`);
    res.json(toOfficer((await store.findUserById(target.id))!));
  });

  return router;
}
