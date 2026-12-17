import { Outlet, createRootRoute } from "@tanstack/react-router";

const RootLayout = () => {
  return <Outlet />;
};

export const Route = createRootRoute({
  component: RootLayout,
});
