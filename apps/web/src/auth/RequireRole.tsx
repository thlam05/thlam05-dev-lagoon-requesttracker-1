import type { ReactNode } from "react";
import type { Role } from "@scaffold/shared";
import { Redirect } from "wouter";
import { LoadingState } from "@/components/layout/states";
import { useAuth } from "./auth-context";

// Signed out goes to /login; the wrong role sees a plain "You do not have access" page.
// The API enforces the same rules: this guard only decides what to show.
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { status, user } = useAuth();
  if (status === "loading") return <LoadingState rows={3} />;
  if (!user) return <Redirect to="/login" />;
  if (!roles.includes(user.role)) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">You do not have access</h1>
        <p className="mt-2 text-muted-foreground">Your account cannot open this page.</p>
      </div>
    );
  }
  return <>{children}</>;
}
