import { createFileRoute } from "@tanstack/react-router";
import { NewTeamPage } from "@/pages/NewTeamPage/index.tsx";

export const Route = createFileRoute("/_authenticated/teams/new")({
  component: NewTeamPage,
});
