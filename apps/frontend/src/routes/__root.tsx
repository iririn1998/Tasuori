import { Outlet, createRootRoute } from "@tanstack/react-router";

// すべての画面に共通するレイアウト。子ルートの画面は <Outlet /> に描画される
const RootLayout = () => {
  return <Outlet />;
};

export const Route = createRootRoute({
  component: RootLayout,
});
