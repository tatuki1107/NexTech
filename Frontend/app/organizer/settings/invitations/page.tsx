
import InvitationManagement from "../_components/InvitationManagement";

export default async function InvitationsPage({ searchParams }: { searchParams: Promise<{ resend?: string | string[] }> }) {
  const { resend } = await searchParams;
  return <InvitationManagement resendId={typeof resend === "string" ? resend : undefined} />;
}
