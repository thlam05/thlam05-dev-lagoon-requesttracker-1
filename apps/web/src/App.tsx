import type { ReactNode } from "react";
import { Route, Switch } from "wouter";
import { AuthProvider } from "@/auth/auth-context";
import { RequireRole } from "@/auth/RequireRole";
import { AppLayout } from "@/components/layout/app-layout";
import DashboardPage from "./pages/dashboard/DashboardPage";
import LoginPage from "./pages/LoginPage";
import OfficersPage from "./pages/officers/OfficersPage";
import RequestDetailPage from "./pages/requests/RequestDetailPage";
import RequestsPage from "./pages/requests/RequestsPage";
import StatusPage from "./pages/status/StatusPage";
import SubmitPage from "./pages/submit/SubmitPage";
import SubmittedPage from "./pages/submitted/SubmittedPage";

const staff = (page: ReactNode) => <RequireRole roles={["officer", "administrator"]}>{page}</RequireRole>;
const admin = (page: ReactNode) => <RequireRole roles={["administrator"]}>{page}</RequireRole>;

export default function App() {
  return (
    <AuthProvider>
        <Switch>
          <Route path="/login" component={LoginPage} />
          <Route>
            <AppLayout>
              <Switch>
                <Route path="/" component={SubmitPage} />
                <Route path="/submitted" component={SubmittedPage} />
                <Route path="/status" component={StatusPage} />
                <Route path="/requests/:reference">{staff(<RequestDetailPage />)}</Route>
                <Route path="/requests">{staff(<RequestsPage />)}</Route>
                <Route path="/dashboard">{admin(<DashboardPage />)}</Route>
                <Route path="/officers">{admin(<OfficersPage />)}</Route>
                <Route>
                  <div className="p-8 text-muted-foreground">Page not found.</div>
                </Route>
              </Switch>
            </AppLayout>
          </Route>
        </Switch>
    </AuthProvider>
  );
}
