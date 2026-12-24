import type { ReactNode } from "react";
import { useAuth } from "@/auth/auth-context";
import { administratorNavigation, officerNavigation, publicNavigation } from "@/config/site";
import { TopNavLayout } from "./top-nav-layout";

// The app's one layout: a top bar whose links follow the signed-in role.
export function AppLayout({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const items = !user
    ? publicNavigation
    : user.role === "administrator"
      ? administratorNavigation
      : officerNavigation;
  return (
    <TopNavLayout
      items={items}
      user={user ? { user: { name: user.name, email: user.email, role: user.role }, onSignOut: () => void signOut() } : undefined}
    >
      {children}
    </TopNavLayout>
  );
}
