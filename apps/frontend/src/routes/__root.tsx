import {
  Outlet,
  createRootRouteWithContext,
  useLocation,
  useRouter,
  type NavigateOptions,
  type ToOptions,
} from "@tanstack/react-router";
import { I18nProvider, RouterProvider } from "react-aria-components";
import { LoadingPage } from "@/pages/LoadingPage/index.tsx";
import { SnackbarProvider } from "@/providers/SnackbarProvider/index.tsx";

declare module "react-aria-components" {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- ライブラリ側の型に宣言をマージするため、type ではなく interface にする必要がある
  interface RouterConfig {
    href: NonNullable<ToOptions["to"]> | (string & {});
    routerOptions: Omit<NavigateOptions, keyof ToOptions>;
  }
}

export type RouterContext = {
  isSignedIn: boolean;
  hasNickname: boolean;
  isAuthFailed: boolean;
};

const isExternalHref = (href: string): boolean => {
  return href === "" || /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(href) || href.startsWith("//");
};

const RootLayout = () => {
  const router = useRouter();
  const pathname = useLocation({ select: (location) => location.pathname });

  return (
    <I18nProvider locale="ja-JP">
      <RouterProvider
        navigate={(to, options) => {
          void router.navigate({ to, ...options });
        }}
        useHref={(href) => (isExternalHref(href) ? href : router.buildLocation({ to: href }).href)}
      >
        <SnackbarProvider resetKey={pathname}>
          <Outlet />
        </SnackbarProvider>
      </RouterProvider>
    </I18nProvider>
  );
};

export const Route = createRootRouteWithContext<RouterContext>()({
  beforeLoad: ({ context }) => {
    if (context.isAuthFailed) {
      throw new Error("Clerk の読み込みに失敗しました。");
    }
  },
  component: RootLayout,
  pendingComponent: LoadingPage,
  pendingMs: 0,
  pendingMinMs: 0,
});
