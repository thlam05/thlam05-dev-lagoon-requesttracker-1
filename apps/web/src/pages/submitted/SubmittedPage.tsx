import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/lib/router";

export default function SubmittedPage() {
  const reference = new URLSearchParams(window.location.search).get("reference");
  return (
    <div className="mx-auto w-full max-w-2xl">
      <PageHeader title="Request submitted" description="We have received your information request." />
      <Card>
        <CardHeader>
          <CardTitle>{reference ? "Your reference number" : "No reference to show"}</CardTitle>
          <CardDescription>
            {reference
              ? "Keep this number. You need it, with your email, to check the status of your request."
              : "Open this page right after submitting a request, or check an existing request by its reference."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {reference ? <p className="break-all font-mono text-2xl font-semibold" data-testid="reference">{reference}</p> : null}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button asChild>
              <Link href="/status">Check status</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">Submit another request</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
