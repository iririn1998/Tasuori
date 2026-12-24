import { createFileRoute } from "@tanstack/react-router";
import { AccountSettingsPage } from "@/pages/AccountSettingsPage/index.tsx";

export const Route = createFileRoute("/_authenticated/account-settings")({
  component: AccountSettingsPage,
});
