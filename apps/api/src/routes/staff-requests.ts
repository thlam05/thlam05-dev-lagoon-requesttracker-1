import {
  CLOSING_REASONS,
  isValidTransition,
  REQUEST_STATUSES,
  transitionNeedsReason,
  type RequestStatus,
} from "@scaffold/shared";
import { Router } from "express";
import { requireRole } from "../middleware/auth";
import type { AuditEntry, RequestPatch, Store } from "../store";

export const PAGE_SIZE = 20;

const isStatus = (value: unknown): value is RequestStatus => REQUEST_STATUSES.some((s) => s === value);

const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);

export function createStaffRequestsRouter(store: Store) {
  const router = Router();
  router.use(requireRole("officer"));

  router.get("/", async (req, res) => {
    const q = String(first(req.query.q) ?? "").trim().slice(0, 200);
    const rawStatus = first(req.query.status) || undefined;
    const page = Number(first(req.query.page) ?? 1);
    if ((rawStatus !== undefined && !isStatus(rawStatus)) || !Number.isInteger(page) || page < 1) {
      res.status(422).json({ error: "Invalid search" });
      return;
    }
    const status = rawStatus as RequestStatus | undefined;
    const { items, total } = await store.listRequests({ q, status, page, pageSize: PAGE_SIZE });
    res.json({ items, total, page, pageSize: PAGE_SIZE });
  });

  router.get("/:reference", async (req, res) => {
    const request = await store.findRequestByReference(req.params.reference!);
    if (!request) {
      res.status(404).json({ error: "Request not found" });
      return;
    }
    res.json({ request, history: await store.listHistory(request.id) });
  });

  router.post("/:reference/transition", async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const to = body.to;
    if (!isStatus(to)) {
      res.status(422).json({ errors: { to: "Choose a valid status" } });
      return;
    }
    if (typeof body.response === "string" && body.response.length > 5000) {
      res.status(422).json({ errors: { response: "Response must be at most 5000 characters" } });
      return;
    }
    const request = await store.findRequestByReference(req.params.reference!);
    if (!request) {
      res.status(404).json({ error: "Request not found" });
      return;
    }
    const closingReason = body.closingReason;
    const from: RequestStatus = request.status;
    if (!isValidTransition(from, to)) {
      res.status(409).json({ error: `A ${from.replace("_", " ")} request cannot move to ${to.replace("_", " ")}` });
      return;
    }

    const patch: RequestPatch = { status: to };
    const response = typeof body.response === "string" ? body.response.trim() : "";
    if (to === "answered") {
      if (!response) {
        res.status(422).json({ errors: { response: "Response is required" } });
        return;
      }
      patch.response = response;
      patch.responseVisible = true;
    }
    if (to === "closed") {
      if (transitionNeedsReason(from, to) && !CLOSING_REASONS.some((r) => r === closingReason)) {
        res.status(422).json({ errors: { closingReason: "Choose a closing reason" } });
        return;
      }
      patch.closingReason = CLOSING_REASONS.find((r) => r === closingReason) ?? null;
    }
    if (to === "in_progress") {
      patch.responseVisible = false;
      patch.closingReason = null;
    }

    const officerId = req.auth!.user.id;
    const target = `request:${request.reference}`;
    const audits: AuditEntry[] = [{ action: "status_change", accountId: officerId, target }];
    if (patch.response !== undefined) audits.push({ action: "response_saved", accountId: officerId, target });
    await store.applyTransition({
      requestId: request.id,
      patch,
      history: { fromStatus: from, toStatus: to, officerId },
      audits,
    });
    res.json({ request: await store.findRequestByReference(request.reference) });
  });

  return router;
}
