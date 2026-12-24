import { requestInputSchema, statusLookupSchema, toFieldErrors } from "@scaffold/shared";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import type { Store } from "../store";

export const SUBMIT_LIMIT_PER_HOUR = 5;
export const NOT_FOUND_MESSAGE = "We found no request with these details.";

export function createPublicRouter(store: Store) {
  const router = Router();

  const submitLimit = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: SUBMIT_LIMIT_PER_HOUR,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many requests. Try again later." },
  });

  router.post("/requests", submitLimit, async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    // Honeypot: a bot fills the hidden field. Answer like a success so it learns nothing, and store nothing.
    if (typeof body.website === "string" && body.website.trim() !== "") {
      const year = new Date().getFullYear();
      res.status(201).json({ reference: `IR-${year}-${String(Math.floor(Math.random() * 99999) + 1).padStart(5, "0")}` });
      return;
    }
    const parsed = requestInputSchema.safeParse(body);
    if (!parsed.success) {
      res.status(422).json({ errors: toFieldErrors(parsed.error) });
      return;
    }
    const { reference } = await store.createRequest(parsed.data, new Date().getFullYear());
    res.status(201).json({ reference });
  });

  router.post("/status", async (req, res) => {
    const parsed = statusLookupSchema.safeParse(req.body ?? {});
    const row = parsed.success ? await store.findRequestByReference(parsed.data.reference.toUpperCase()) : undefined;
    if (!parsed.success || !row || row.email.toLowerCase() !== parsed.data.email) {
      res.status(404).json({ message: NOT_FOUND_MESSAGE });
      return;
    }
    const showResponse = (row.status === "answered" || row.status === "closed") && row.responseVisible && row.response;
    res.json({
      subject: row.subject,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      ...(showResponse ? { response: row.response } : {}),
    });
  });

  return router;
}
