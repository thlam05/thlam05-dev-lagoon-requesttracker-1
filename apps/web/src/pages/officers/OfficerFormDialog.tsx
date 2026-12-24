import { useState, type FormEvent } from "react";
import type { FieldErrors, Officer, OfficerWithPassword } from "@scaffold/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ApiError, api } from "@/lib/api";

type Props = {
  /** The officer being edited; undefined when adding. */
  officer?: Officer;
  onClose: () => void;
  onCreated: (result: OfficerWithPassword) => void;
  onUpdated: (officer: Officer) => void;
};

export function OfficerFormDialog({ officer, onClose, onCreated, onUpdated }: Props) {
  const [name, setName] = useState(officer?.name ?? "");
  const [email, setEmail] = useState(officer?.email ?? "");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setFormError(null);
    try {
      if (officer) onUpdated(await api.updateOfficer(officer.id, { name, email }));
      else onCreated(await api.createOfficer({ name, email }));
    } catch (err) {
      if (err instanceof ApiError && err.errors) setErrors(err.errors);
      else setFormError(err instanceof ApiError ? err.message : "Could not save the officer. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{officer ? "Edit officer" : "Add officer"}</DialogTitle>
          <DialogDescription>
            {officer ? "Change this officer's name or email." : "A temporary password is shown once after you save."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate>
          <FieldGroup>
            {formError ? (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            ) : null}
            <Field>
              <FieldLabel htmlFor="officer-name">Name</FieldLabel>
              <Input
                id="officer-name"
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={Boolean(errors.name)}
                required
              />
              {errors.name ? <FieldError>{errors.name}</FieldError> : null}
            </Field>
            <Field>
              <FieldLabel htmlFor="officer-email">Email</FieldLabel>
              <Input
                id="officer-email"
                type="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(errors.email)}
                required
              />
              {errors.email ? <FieldError>{errors.email}</FieldError> : null}
            </Field>
          </FieldGroup>
          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {officer ? "Save changes" : "Add officer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
