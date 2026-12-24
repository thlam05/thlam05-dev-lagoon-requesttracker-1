import { REQUEST_STATUSES } from "@scaffold/shared";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, type RequestPage } from "@/lib/api";
import { formatDate, formatNumber } from "@/lib/format";
import { Link } from "@/lib/router";
import { RequestStatusBadge, STATUS_LABELS } from "./status-badge";

export default function RequestsPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<RequestPage>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  const load = useCallback(() => {
    let current = true;
    setLoading(true);
    setError(undefined);
    api
      .listRequests(q, status, page)
      .then((result) => current && setData(result))
      .catch((e: unknown) => current && setError(e instanceof Error ? e.message : "Could not load requests"))
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, [q, status, page, attempt]);

  useEffect(() => load(), [load]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <PageHeader title="Requests" description="Information requests waiting for staff." />
      <div className="mb-6 grid gap-4 sm:grid-cols-[1fr_12rem]">
        <div className="space-y-2">
          <Label htmlFor="request-search">Search requests</Label>
          <Input
            id="request-search"
            type="search"
            placeholder="Reference, name, email or subject"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="request-status">Status</Label>
          <NativeSelect
            id="request-status"
            className="w-full"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <NativeSelectOption value="">All statuses</NativeSelectOption>
            {REQUEST_STATUSES.map((s) => (
              <NativeSelectOption key={s} value={s}>
                {STATUS_LABELS[s]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => setAttempt(attempt + 1)} />
      ) : loading && !data ? (
        <LoadingState rows={5} label="Loading requests" />
      ) : data && data.items.length === 0 ? (
        <EmptyState title="No requests found" description="Try a different search or status." />
      ) : data ? (
        <div aria-busy={loading}>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Requester</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submitted</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((r) => (
                  <TableRow key={r.id} data-testid={`request-row-${r.reference}`}>
                    <TableCell>
                      <Link href={`/requests/${r.reference}`} className="font-medium underline-offset-4 hover:underline">
                        {r.reference}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-64 truncate">{r.subject}</TableCell>
                    <TableCell>{r.name}</TableCell>
                    <TableCell>
                      <RequestStatusBadge status={r.status} />
                    </TableCell>
                    <TableCell>{formatDate(r.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="space-y-3 md:hidden">
            {data.items.map((r) => (
              <li key={r.id} data-testid={`request-card-${r.reference}`}>
                <Card>
                  <CardContent className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Link href={`/requests/${r.reference}`} className="font-medium underline-offset-4 hover:underline">
                        {r.reference}
                      </Link>
                      <RequestStatusBadge status={r.status} />
                    </div>
                    <p className="break-words">{r.subject}</p>
                    <p className="text-sm text-muted-foreground">
                      {r.name} - {formatDate(r.createdAt)}
                    </p>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
          <nav className="mt-6 flex items-center justify-between gap-2" aria-label="Pagination">
            <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <p className="text-sm text-muted-foreground">
              Page {formatNumber(data.page)} of {formatNumber(pages)} ({formatNumber(data.total)} requests)
            </p>
            <Button variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </nav>
        </div>
      ) : null}
    </div>
  );
}
