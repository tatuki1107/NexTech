import AccountLayout from "@/app/_components/AccountLayout";
import AccountForm from "@/app/_components/AccountForm";
import { accountDestination } from "@/app/_lib/account-destination";
import type { AccountSearch } from "@/app/_lib/account-destination";

export default async function AccountPage({ searchParams }: { searchParams: AccountSearch }) {
  const { returnTo } = await searchParams;
  return (
    <AccountLayout role="participant">
      <AccountForm role="participant" signup returnTo={returnTo ? accountDestination(returnTo, "participant") : undefined} />
    </AccountLayout>
  );
}
