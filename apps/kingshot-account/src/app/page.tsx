import { AccountDashboard } from "@/components/account-dashboard";
import { getKingshotAccount, MightPulseError } from "@/lib/mightpulse";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let account;
  let errorMessage: string | undefined;
  let errorCode: string | undefined;
  try {
    account = await getKingshotAccount();
  } catch (error) {
    errorMessage = error instanceof MightPulseError
      ? error.message
      : "The account report is temporarily unavailable.";
    errorCode = error instanceof MightPulseError ? error.code : "INTERNAL_ERROR";
  }

  if (account) return <AccountDashboard initialAccount={account} />;
  return <AccountDashboard initialError={{ code: errorCode ?? "INTERNAL_ERROR", message: errorMessage ?? "The account report is temporarily unavailable." }} />;
}
