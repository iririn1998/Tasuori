import { createFileRoute } from "@tanstack/react-router";
import { useWorkspaceSummary } from "@/hooks/useWorkspaceSummary.ts";
import { TeamSettingsPage } from "@/pages/TeamSettingsPage/index.tsx";

const TeamSettingsRoute = () => {
  const { workspaceId } = Route.useParams();

  return <TeamSettingsPage key={workspaceId} workspace={useWorkspaceSummary(workspaceId)} />;
};

export const Route = createFileRoute("/_authenticated/teams/$workspaceId/settings")({
  component: TeamSettingsRoute,
});
