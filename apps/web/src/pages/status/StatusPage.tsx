import { useState, type FormEvent } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/layout/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { api, ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { PublicStatus, RequestStatus } from "@scaffold/shared";

const STATUS_LABELS: Record<RequestStatus, string> = {
  new: "New",
  in_progress: "In progress",
  answered: "Answered",
  closed: "Closed",
};

export default function StatusPage() {
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notFound, setNotFound] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [result, setResult] = useState<PublicStatus | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setNotFound(null);
    setFailure(null);
    setResult(null);
    const missing: Record<string, string> = {};
    if (!reference.trim()) missing.reference = "Enter your reference number";
    if (!email.trim()) missing.email = "Enter your email address";
    if (Object.keys(missing).length > 0) {
      setErrors(missing);
      setBusy(false);
      return;
    }
    try {
      setResult(await api.lookupStatus(reference.trim(), email.trim()));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setNotFound(err.message);
      else if (err instanceof ApiError && err.errors) setErrors(err.errors);
      else setFailure("Could not check your request. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const fieldError = (name: string) => (errors[name] ? [{ message: errors[name] }] : undefined);

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <PageHeader title="Check request status" description="Enter your reference number to see where your request stands." />
      <Card>
        <form onSubmit={onSubmit} noValidate>
          <CardContent>
            <FieldGroup>
              <Field data-invalid={!!errors.reference}>
                <FieldLabel htmlFor="reference">Reference number</FieldLabel>
                <Input id="reference" value={reference} onChange={(e) => setReference(e.target.value)} aria-invalid={!!errors.reference} />
                <FieldError errors={fieldError("reference")} />
              </Field>
              <Field data-invalid={!!errors.email}>
                <FieldLabel htmlFor="status-email">Email</FieldLabel>
                <Input id="status-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} />
                <FieldError errors={fieldError("email")} />
              </Field>
            </FieldGroup>
          </CardContent>
          <CardFooter>
            <Button type="submit" disabled={busy} className="w-full sm:w-auto">
              {busy ? <Spinner /> : null}
              Check status
            </Button>
          </CardFooter>
        </form>
      </Card>

      {busy ? <p role="status" className="text-muted-foreground">Checking...</p> : null}
      {notFound ? <p role="alert" className="text-destructive">{notFound}</p> : null}
      {failure ? <ErrorState message={failure} /> : null}
      {result ? (
        <Card aria-label="Request status">
          <CardHeader>
            <CardTitle className="break-words">{result.subject}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 sm:grid-cols-[auto_1fr] sm:gap-x-6">
              <dt className="text-muted-foreground">Status</dt>
              <dd><Badge variant="secondary">{STATUS_LABELS[result.status]}</Badge></dd>
              <dt className="text-muted-foreground">Submitted</dt>
              <dd>{formatDateTime(result.createdAt)}</dd>
              <dt className="text-muted-foreground">Last updated</dt>
              <dd>{formatDateTime(result.updatedAt)}</dd>
              {result.response ? (
                <>
                  <dt className="text-muted-foreground">Response</dt>
                  <dd className="whitespace-pre-wrap break-words">{result.response}</dd>
                </>
              ) : null}
            </dl>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
