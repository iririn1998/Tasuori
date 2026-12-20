import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/pages/HomePage/index.tsx";

export const Route = createFileRoute("/_authenticated/")({
  component: HomePage,
});
