import { useCallback, useEffect, useState } from "react";
import type { DashboardCounts } from "@scaffold/shared";
import { ErrorState, LoadingState } from "@/components/layout/states";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { api } from "@/lib/api";
import { formatNumber } from "@/lib/format";

const CARDS: { key: keyof DashboardCounts; label: string }[] = [
  { key: "new", label: "New" },
  { key: "in_progress", label: "In progress" },
  { key: "answered", label: "Answered" },
  { key: "closed", label: "Closed" },
  { key: "total", label: "Total" },
];

export default function DashboardPage() {
  const [counts, setCounts] = useState<DashboardCounts | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    setCounts(null);
    api
      .dashboard()
      .then(setCounts)
      .catch(() => setError("Could not load the dashboard."));
  }, []);

  useEffect(load, [load]);

  return (
    <>
      <PageHeader title="Dashboard" description="How requests are moving through the team." />
      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !counts ? (
        <LoadingState rows={3} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {CARDS.map((c) => (
            <Card key={c.key} className="gap-2" data-testid={`count-${c.key}`}>
              <CardHeader>
                <CardDescription>{c.label}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-semibold tabular-nums">{formatNumber(counts[c.key])}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
