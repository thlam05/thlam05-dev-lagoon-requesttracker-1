import { useCallback, useEffect, useState } from "react";
import type { Officer, OfficerWithPassword } from "@scaffold/shared";
import { KeyRound, Pencil, UserMinus, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/auth/auth-context";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ApiError, api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { OfficerFormDialog } from "./OfficerFormDialog";
import { TempPasswordDialog } from "./TempPasswordDialog";

type Form = { officer?: Officer } | null;

function StatusBadge({ officer }: { officer: Officer }) {
  return <Badge variant={officer.active ? "secondary" : "outline"}>{officer.active ? "Active" : "Deactivated"}</Badge>;
}

export default function OfficersPage() {
  const { user } = useAuth();
  const [officers, setOfficers] = useState<Officer[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(null);
  const [password, setPassword] = useState<OfficerWithPassword | null>(null);
  const [confirming, setConfirming] = useState<Officer | null>(null);

  const load = useCallback(() => {
    setError(null);
    setOfficers(null);
    api
      .officers()
      .then(setOfficers)
      .catch(() => setError("Could not load officers."));
  }, []);

  useEffect(load, [load]);

  const replace = (updated: Officer) =>
    setOfficers((list) => list?.map((o) => (o.id === updated.id ? updated : o)) ?? list);

  const fail = (err: unknown) => toast.error(err instanceof ApiError ? err.message : "Something went wrong. Try again.");

  async function resetPassword(officer: Officer) {
    try {
      const result = await api.resetOfficerPassword(officer.id);
      replace(result.officer);
      setPassword(result);
    } catch (err) {
      fail(err);
    }
  }

  async function deactivate(officer: Officer) {
    setConfirming(null);
    try {
      replace(await api.deactivateOfficer(officer.id));
      toast.success(`${officer.name} was deactivated.`);
    } catch (err) {
      fail(err);
    }
  }

  const actions = (o: Officer) => (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" onClick={() => setForm({ officer: o })} aria-label={`Edit ${o.name}`}>
        <Pencil /> Edit
      </Button>
      <Button variant="outline" size="sm" onClick={() => void resetPassword(o)} aria-label={`Reset password for ${o.name}`}>
        <KeyRound /> Reset password
      </Button>
      {o.active && o.id !== user?.id ? (
        <Button variant="outline" size="sm" onClick={() => setConfirming(o)} aria-label={`Deactivate ${o.name}`}>
          <UserMinus /> Deactivate
        </Button>
      ) : null}
    </div>
  );

  return (
    <>
      <PageHeader
        title="Officers"
        description="Manage officer accounts."
        actions={
          <Button onClick={() => setForm({})}>
            <UserPlus /> Add officer
          </Button>
        }
      />
      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !officers ? (
        <LoadingState rows={4} />
      ) : officers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No officers yet"
          description="Add an officer so requests can be answered."
          action={<Button onClick={() => setForm({})}>Add officer</Button>}
        />
      ) : (
        <>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {officers.map((o) => (
                  <TableRow key={o.id} data-testid={`officer-row-${o.id}`}>
                    <TableCell className="font-medium">{o.name}</TableCell>
                    <TableCell>{o.email}</TableCell>
                    <TableCell>
                      <StatusBadge officer={o} />
                    </TableCell>
                    <TableCell>{formatDate(o.createdAt)}</TableCell>
                    <TableCell>{actions(o)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="space-y-3 md:hidden">
            {officers.map((o) => (
              <Card key={o.id} data-testid={`officer-card-${o.id}`}>
                <CardContent className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium">{o.name}</p>
                      <p className="break-all text-sm text-muted-foreground">{o.email}</p>
                    </div>
                    <StatusBadge officer={o} />
                  </div>
                  <p className="text-sm text-muted-foreground">Added {formatDate(o.createdAt)}</p>
                  {actions(o)}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {form ? (
        <OfficerFormDialog
          officer={form.officer}
          onClose={() => setForm(null)}
          onCreated={(result) => {
            setForm(null);
            setOfficers((list) => [...(list ?? []), result.officer]);
            setPassword(result);
          }}
          onUpdated={(updated) => {
            setForm(null);
            replace(updated);
            toast.success("Officer updated.");
          }}
        />
      ) : null}
      {password ? <TempPasswordDialog result={password} onClose={() => setPassword(null)} /> : null}
      <AlertDialog open={confirming !== null} onOpenChange={(open) => !open && setConfirming(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate {confirming?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              They will no longer be able to sign in. Their account and history are kept.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => confirming && void deactivate(confirming)}>
              Deactivate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
