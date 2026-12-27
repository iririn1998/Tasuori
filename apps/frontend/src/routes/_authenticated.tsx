import { createFileRoute, redirect } from "@tanstack/react-router";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import { AppLayout } from "@/layouts/AppLayout/index.tsx";
import { queryClient } from "@/queryClient.ts";

const AuthenticatedLayout = () => {
  const { userId } = Route.useRouteContext();

  return <AppLayout userId={userId} />;
};

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ context }) => {
    const { userId } = context;
    if (!userId) {
      throw redirect({ to: "/login" });
    }
    if (!context.hasNickname) {
      throw redirect({ to: "/account-setup" });
    }
    // サイドバーで使うため、どの画面でも先に読み込んでおく
    await queryClient.ensureQueryData(workspacesQuery);
    return { userId };
  },
  component: AuthenticatedLayout,
});
