import { definePreview } from "@storybook/react-vite";
import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";
import "destyle.css";
import "../src/styles/global.css";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { I18nProvider } from "react-aria-components";
import { mocked, sb } from "storybook/test";
import { SnackbarProvider } from "@/providers/SnackbarProvider/index.tsx";
import { queryClient } from "@/queryClient.ts";
import { createRealtimeConnection } from "@/realtime/createRealtimeConnection.ts";
import { presenceStore } from "@/realtime/presenceStore.ts";
import { disposeRealtimeConnections } from "@/realtime/realtimeConnections.ts";
import { disposeTaskSyncRegistries } from "@/sync/taskSyncRegistries.ts";

sb.mock(import("@clerk/react"));
sb.mock(import("../src/api/workspaces.ts"), { spy: true });
sb.mock(import("../src/api/tasks.ts"), { spy: true });
sb.mock(import("../src/api/members.ts"), { spy: true });
sb.mock(import("../src/api/invitations.ts"), { spy: true });
sb.mock(import("../src/pages/TeamSettingsPage/api/invitations.ts"), { spy: true });
sb.mock(import("../src/pages/NewTeamPage/api/createWorkspace.ts"), { spy: true });
sb.mock(import("../src/hooks/useToday.ts"), { spy: true });
sb.mock(import("../src/hooks/useWorkspace.ts"), { spy: true });
sb.mock(import("../src/layouts/AppLayout/hooks/useSyncStatus.ts"), { spy: true });
sb.mock(import("../src/sync/outbox.ts"), { spy: true });
sb.mock(import("../src/realtime/createRealtimeConnection.ts"), { spy: true });

export default definePreview({
  addons: [addonDocs(), addonA11y()],
  beforeAll: () => {
    const preventLinkNavigation = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest("#storybook-root a[href]")) {
        e.preventDefault();
      }
    };
    document.addEventListener("click", preventLinkNavigation);
    return () => document.removeEventListener("click", preventLinkNavigation);
  },
  beforeEach: () => {
    queryClient.clear();
    disposeTaskSyncRegistries();
    disposeRealtimeConnections();
    presenceStore.clear();
    // サーバーがないので、つなぎに行かせない
    mocked(createRealtimeConnection).mockReturnValue({ send: () => {}, dispose: () => {} });
  },
  decorators: [
    (Story) => (
      <QueryClientProvider client={queryClient}>
        <I18nProvider locale="ja-JP">
          <SnackbarProvider>
            <Story />
          </SnackbarProvider>
        </I18nProvider>
      </QueryClientProvider>
    ),
    (Story) => {
      const router = createRouter({
        routeTree: createRootRoute({ component: () => <Story />, notFoundComponent: () => null }),
        history: createMemoryHistory(),
      });
      return <RouterProvider router={router} />;
    },
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
});
