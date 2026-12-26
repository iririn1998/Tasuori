import { QueryClientProvider } from "@tanstack/react-query";
import { Outlet, createRootRouteWithContext, useLocation } from "@tanstack/react-router";
import { I18nProvider } from "react-aria-components";
import { LoadingPage } from "@/pages/LoadingPage/index.tsx";
import { SnackbarProvider } from "@/providers/SnackbarProvider/index.tsx";
import { queryClient } from "@/queryClient.ts";

export type RouterContext = {
  // ログインしていなければ null
  userId: string | null;
  hasNickname: boolean;
};

const RootLayout = () => {
  const pathname = useLocation({ select: (location) => location.pathname });

  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="ja-JP">
        <SnackbarProvider resetKey={pathname}>
          <Outlet />
        </SnackbarProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
};

export const Route = createRootRouteWithContext<RouterContext>()({
  // beforeLoad がないと読み込み不要なルートとみなされ、初回の読み込み中に pendingComponent が表示されない
  beforeLoad: () => {},
  component: RootLayout,
  pendingComponent: LoadingPage,
  pendingMs: 0,
  pendingMinMs: 0,
});
