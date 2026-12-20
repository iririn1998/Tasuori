import { createFileRoute } from "@tanstack/react-router";
import { PasswordResetPage } from "@/pages/PasswordResetPage/index.tsx";

export const Route = createFileRoute("/_guest/password-reset")({
  component: PasswordResetPage,
});
