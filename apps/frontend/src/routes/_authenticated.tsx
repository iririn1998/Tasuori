import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppLayout } from "@/layouts/AppLayout/index.tsx";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: ({ context }) => {
    if (!context.isSignedIn) {
      throw redirect({ to: "/login" });
    }
    if (!context.hasNickname) {
      throw redirect({ to: "/account-setup" });
    }
  },
  component: AppLayout,
});
