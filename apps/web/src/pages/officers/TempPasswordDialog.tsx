import type { OfficerWithPassword } from "@scaffold/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function TempPasswordDialog({ result, onClose }: { result: OfficerWithPassword; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Temporary password</DialogTitle>
          <DialogDescription>
            Give this password to {result.officer.name} now. It is shown only once, and they must change it when they
            sign in.
          </DialogDescription>
        </DialogHeader>
        <p className="rounded-md border bg-muted p-3 font-mono text-sm break-all" data-testid="temporary-password">
          {result.temporaryPassword}
        </p>
        <DialogFooter>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
