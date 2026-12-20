import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppLayout } from "@/layouts/AppLayout/index.tsx";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: ({ context }) => {
    if (!context.isSignedIn) {
      throw redirect({ to: "/login" });
    }
  },
  component: AppLayout,
});
