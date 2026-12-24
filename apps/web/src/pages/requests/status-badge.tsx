import type { RequestStatus } from "@scaffold/shared";
import { Badge } from "@/components/ui/badge";

export const STATUS_LABELS: Record<RequestStatus, string> = {
  new: "New",
  in_progress: "In progress",
  answered: "Answered",
  closed: "Closed",
};

const styles: Record<RequestStatus, string> = {
  new: "border-warning/30 bg-warning/10 text-warning",
  in_progress: "border-primary/30 bg-primary/10 text-primary",
  answered: "border-success/30 bg-success/10 text-success",
  closed: "",
};

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  return (
    <Badge variant="outline" className={styles[status]}>
      {STATUS_LABELS[status]}
    </Badge>
  );
}
