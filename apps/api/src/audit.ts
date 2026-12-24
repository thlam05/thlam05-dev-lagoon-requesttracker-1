import type { AuditAction } from "@scaffold/shared";
import type { Store } from "./store";

/** Writes one audit_log row. Targets are identifiers (user:12, request:IR-2026-00001), never payloads. */
export function audit(store: Store, action: AuditAction, accountId: number | null, target: string | null = null) {
  return store.addAudit({ action, accountId, target });
}
