import { PageHeader } from "@/components/layout/page-header";

// Route stubs: each page already has its route, guard and heading, so the cards that build
// the real screens only replace the component.
function Stub({ title, description }: { title: string; description: string }) {
  return <PageHeader title={title} description={description} />;
}

export const SubmitPage = () => <Stub title="Submit an information request" description="Tell us what information you are looking for." />;
export const SubmittedPage = () => <Stub title="Request submitted" description="Keep your reference number to check the status of your request." />;
export const StatusPage = () => <Stub title="Check request status" description="Enter your reference number to see where your request stands." />;
export const RequestsPage = () => <Stub title="Requests" description="Information requests waiting for staff." />;
export const RequestDetailPage = () => <Stub title="Request" description="Details, history and response for one request." />;
export const DashboardPage = () => <Stub title="Dashboard" description="How requests are moving through the team." />;
export const OfficersPage = () => <Stub title="Officers" description="Manage officer accounts." />;
