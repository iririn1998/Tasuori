import { createFileRoute, redirect } from "@tanstack/react-router";
import { AccountSetupPage } from "@/pages/AccountSetupPage/index.tsx";

export const Route = createFileRoute("/account-setup")({
  beforeLoad: ({ context }) => {
    if (!context.isSignedIn) {
      throw redirect({ to: "/login" });
    }
    if (context.hasNickname) {
      throw redirect({ to: "/" });
    }
  },
  component: AccountSetupPage,
});
