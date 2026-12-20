import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_guest")({
  beforeLoad: ({ context }) => {
    if (context.isSignedIn) {
      throw redirect({ to: "/" });
    }
  },
});
