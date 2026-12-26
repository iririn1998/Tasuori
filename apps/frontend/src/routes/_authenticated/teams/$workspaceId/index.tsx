import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/teams/$workspaceId/")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/teams/$workspaceId/tasks", params });
  },
});
