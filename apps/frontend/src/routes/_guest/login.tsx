import { createFileRoute } from "@tanstack/react-router";
import { LoginPage } from "@/pages/LoginPage/index.tsx";

export const Route = createFileRoute("/_guest/login")({
  component: LoginPage,
});
