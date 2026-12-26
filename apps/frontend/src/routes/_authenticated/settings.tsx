import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@/pages/SettingsPage/index.tsx";

export const Route = createFileRoute("/_authenticated/settings")({
  component: SettingsPage,
});
