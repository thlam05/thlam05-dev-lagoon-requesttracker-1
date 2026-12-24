import { CLOSING_REASONS, isValidTransition, type ClosingReason, type RequestStatus } from "@scaffold/shared";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "wouter";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState, LoadingState } from "@/components/layout/states";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError, type HistoryItem, type StaffRequest } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { Link } from "@/lib/router";
import { RequestStatusBadge, STATUS_LABELS } from "./status-badge";

export default function RequestDetailPage() {
  const reference = useParams<{ reference: string }>().reference ?? "";
  const [request, setRequest] = useState<StaffRequest>();
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [error, setError] = useState<string>();
  const [response, setResponse] = useState("");
  const [reason, setReason] = useState<ClosingReason | "">("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError(undefined);
    api
      .getRequest(reference)
      .then((data) => {
        setRequest(data.request);
        setHistory(data.history);
        setResponse(data.request.response ?? "");
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load this request"));
  }, [reference]);

  useEffect(load, [load]);

  async function move(to: RequestStatus, extra: { response?: string; closingReason?: ClosingReason } = {}) {
    setBusy(true);
    setFieldErrors({});
    setActionError(undefined);
    try {
      await api.transition(reference, { to, ...extra });
      setReason("");
      load();
    } catch (e) {
      if (e instanceof ApiError && e.errors) setFieldErrors(e.errors);
      else setActionError(e instanceof Error ? e.message : "Could not update the request");
    } finally {
      setBusy(false);
    }
  }

  if (error) return <div className="mx-auto w-full max-w-3xl px-4 py-8"><ErrorState message={error} onRetry={load} /></div>;
  if (!request) return <div className="mx-auto w-full max-w-3xl px-4 py-8"><LoadingState rows={4} label="Loading request" /></div>;

  const can = (to: RequestStatus) => isValidTransition(request.status, to);
  const closeNeedsReason = request.status === "in_progress";

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8">
      <PageHeader
        title={request.reference}
        description={request.subject}
        actions={
          <>
            <RequestStatusBadge status={request.status} />
            <Button variant="outline" asChild>
              <Link href="/requests">Back to requests</Link>
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Request</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm text-muted-foreground">
            {request.name} ({request.email}) - {formatDateTime(request.createdAt)}
          </p>
          <p className="break-words whitespace-pre-wrap">{request.description}</p>
          {request.closingReason ? <p className="text-sm">Closing reason: {request.closingReason}</p> : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Handling</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {actionError ? (
            <Alert variant="destructive">
              <AlertDescription>{actionError}</AlertDescription>
            </Alert>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="response">Response</Label>
            <Textarea
              id="response"
              rows={6}
              value={response}
              maxLength={5000}
              aria-invalid={fieldErrors.response ? true : undefined}
              aria-describedby={fieldErrors.response ? "response-error" : undefined}
              onChange={(e) => setResponse(e.target.value)}
            />
            {fieldErrors.response ? (
              <p id="response-error" role="alert" className="text-sm text-destructive">
                {fieldErrors.response}
              </p>
            ) : null}
          </div>
          {closeNeedsReason && can("closed") ? (
            <div className="space-y-2">
              <Label htmlFor="closing-reason">Closing reason</Label>
              <NativeSelect
                id="closing-reason"
                className="w-full sm:w-72"
                value={reason}
                aria-invalid={fieldErrors.closingReason ? true : undefined}
                onChange={(e) => setReason(e.target.value as ClosingReason | "")}
              >
                <NativeSelectOption value="">Choose a reason</NativeSelectOption>
                {CLOSING_REASONS.map((r) => (
                  <NativeSelectOption key={r} value={r}>
                    {r}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              {fieldErrors.closingReason ? (
                <p role="alert" className="text-sm text-destructive">
                  {fieldErrors.closingReason}
                </p>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {request.status === "new" ? (
              <Button disabled={busy} onClick={() => void move("in_progress")}>
                Start work
              </Button>
            ) : null}
            {request.status === "closed" || request.status === "answered" ? (
              <Button variant="outline" disabled={busy} onClick={() => void move("in_progress")}>
                Reopen
              </Button>
            ) : null}
            {can("answered") ? (
              <Button disabled={busy} onClick={() => void move("answered", { response })}>
                Save response and mark answered
              </Button>
            ) : null}
            {can("closed") ? (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => void move("closed", closeNeedsReason && reason ? { closingReason: reason } : {})}
              >
                Close request
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">No changes yet.</p>
          ) : (
            <ol className="space-y-2">
              {history.map((h, i) => (
                <li key={`${h.at}-${i}`} className="text-sm">
                  <span className="font-medium">
                    {h.fromStatus ? `${STATUS_LABELS[h.fromStatus]} to ${STATUS_LABELS[h.toStatus]}` : STATUS_LABELS[h.toStatus]}
                  </span>
                  <span className="text-muted-foreground">
                    {" "}
                    by {h.officerName ?? "the system"} on {formatDateTime(h.at)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
