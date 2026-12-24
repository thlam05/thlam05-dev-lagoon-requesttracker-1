import { lazy, Suspense, type ReactNode } from "react";
import { Route, Switch } from "wouter";
import { AuthProvider } from "@/auth/auth-context";
import { RequireRole } from "@/auth/RequireRole";
import { AppLayout } from "@/components/layout/app-layout";
import { LoadingState } from "@/components/layout/states";
import DashboardPage from "./pages/dashboard/DashboardPage";
import LoginPage from "./pages/LoginPage";
import OfficersPage from "./pages/officers/OfficersPage";
import RequestDetailPage from "./pages/requests/RequestDetailPage";
import RequestsPage from "./pages/requests/RequestsPage";
import StatusPage from "./pages/status/StatusPage";
import SubmitPage from "./pages/submit/SubmitPage";
import SubmittedPage from "./pages/submitted/SubmittedPage";

// Example pages (src/examples) exist only in development: in a production build
// `import.meta.env.DEV` is false, so this import is removed from the bundle.
const ExampleRoutes = import.meta.env.DEV ? lazy(() => import("@/examples/ExampleRoutes")) : null;

const staff = (page: ReactNode) => <RequireRole roles={["officer", "administrator"]}>{page}</RequireRole>;
const admin = (page: ReactNode) => <RequireRole roles={["administrator"]}>{page}</RequireRole>;

export default function App() {
  return (
    <AuthProvider>
      <Suspense fallback={<div className="p-8"><LoadingState rows={3} /></div>}>
        <Switch>
          <Route path="/login" component={LoginPage} />
          {ExampleRoutes && <Route path="/examples/*?" component={ExampleRoutes} />}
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
      </Suspense>
    </AuthProvider>
  );
}
