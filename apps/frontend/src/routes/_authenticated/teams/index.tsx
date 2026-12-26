import { createFileRoute, redirect } from "@tanstack/react-router";

// チームの一覧の画面は作らない
export const Route = createFileRoute("/_authenticated/teams/")({
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
});
