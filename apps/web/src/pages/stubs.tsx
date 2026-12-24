import { PageHeader } from "@/components/layout/page-header";

// Route stubs: each page already has its route, guard and heading, so the cards that build
// the real screens only replace the component.
function Stub({ title, description }: { title: string; description: string }) {
  return <PageHeader title={title} description={description} />;
}

export const RequestsPage = () => <Stub title="Requests" description="Information requests waiting for staff." />;
export const RequestDetailPage = () => <Stub title="Request" description="Details, history and response for one request." />;
export const DashboardPage = () => <Stub title="Dashboard" description="How requests are moving through the team." />;
export const OfficersPage = () => <Stub title="Officers" description="Manage officer accounts." />;
