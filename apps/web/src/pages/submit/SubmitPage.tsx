import { useState, type FormEvent } from "react";
import { useLocation } from "wouter";
import { PageHeader } from "@/components/layout/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";

const empty = { name: "", email: "", subject: "", description: "", website: "" };

export default function SubmitPage() {
  const [, navigate] = useLocation();
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (field: keyof typeof empty) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [field]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setFormError(null);
    try {
      const { reference } = await api.submitRequest(values);
      navigate(`/submitted?reference=${encodeURIComponent(reference)}`);
    } catch (err) {
      if (err instanceof ApiError && err.errors) setErrors(err.errors);
      else setFormError(err instanceof ApiError ? err.message : "Could not send your request. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const fieldError = (name: string) => (errors[name] ? [{ message: errors[name] }] : undefined);

  return (
    <div className="mx-auto w-full max-w-2xl">
      <PageHeader title="Submit an information request" description="Tell us what information you are looking for." />
      <Card>
        <form onSubmit={onSubmit} noValidate>
          <CardContent>
            <FieldGroup>
              {formError ? (
                <Alert variant="destructive">
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              ) : null}
              <Field data-invalid={!!errors.name}>
                <FieldLabel htmlFor="name">Your name</FieldLabel>
                <Input id="name" autoComplete="name" value={values.name} onChange={set("name")} aria-invalid={!!errors.name} />
                <FieldError errors={fieldError("name")} />
              </Field>
              <Field data-invalid={!!errors.email}>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input id="email" type="email" autoComplete="email" value={values.email} onChange={set("email")} aria-invalid={!!errors.email} />
                <FieldError errors={fieldError("email")} />
              </Field>
              <Field data-invalid={!!errors.subject}>
                <FieldLabel htmlFor="subject">Subject</FieldLabel>
                <Input id="subject" value={values.subject} onChange={set("subject")} aria-invalid={!!errors.subject} />
                <FieldError errors={fieldError("subject")} />
              </Field>
              <Field data-invalid={!!errors.description}>
                <FieldLabel htmlFor="description">Description</FieldLabel>
                <Textarea id="description" rows={6} value={values.description} onChange={set("description")} aria-invalid={!!errors.description} />
                <FieldError errors={fieldError("description")} />
              </Field>
              <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
                <label htmlFor="website">Leave this field empty</label>
                <input id="website" name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={set("website")} />
              </div>
            </FieldGroup>
          </CardContent>
          <CardFooter>
            <Button type="submit" disabled={busy} className="w-full sm:w-auto">
              {busy ? <Spinner /> : null}
              Submit request
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
