import { createFileRoute } from "@tanstack/react-router";
import { InvitationsPage } from "@/pages/InvitationsPage/index.tsx";

export const Route = createFileRoute("/_authenticated/invitations")({
  component: InvitationsPage,
});
