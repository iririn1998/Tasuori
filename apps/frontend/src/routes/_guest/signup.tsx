import { createFileRoute } from "@tanstack/react-router";
import { SignupPage } from "@/pages/SignupPage/index.tsx";

export const Route = createFileRoute("/_guest/signup")({
  component: SignupPage,
});
