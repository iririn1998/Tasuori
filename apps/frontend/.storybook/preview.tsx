import { definePreview } from "@storybook/react-vite";
import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";
import "destyle.css";
import "../src/styles/global.css";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { I18nProvider } from "react-aria-components";
import { sb } from "storybook/test";
import { SnackbarProvider } from "@/providers/SnackbarProvider/index.tsx";

sb.mock(import("@clerk/react"));
sb.mock(import("../src/hooks/useToday.ts"), { spy: true });
sb.mock(import("../src/hooks/useWorkspace.ts"), { spy: true });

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
  decorators: [
    (Story) => (
      <I18nProvider locale="ja-JP">
        <SnackbarProvider>
          <Story />
        </SnackbarProvider>
      </I18nProvider>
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
