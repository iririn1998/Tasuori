import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ClerkProvider } from "@clerk/react";
import { ErrorBoundary } from "react-error-boundary";
import "destyle.css";
import "./styles/global.css";
import { App } from "./App.tsx";
import { InternalServerErrorPage } from "./pages/InternalServerErrorPage/index.tsx";
import { router } from "./router.ts";

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
if (!publishableKey) {
  throw new Error(
    "VITE_CLERK_PUBLISHABLE_KEY が設定されていません。apps/frontend/.env.local を確認してください。",
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary FallbackComponent={InternalServerErrorPage}>
      <ClerkProvider
        publishableKey={publishableKey}
        signInUrl="/login"
        signUpUrl="/signup"
        afterSignOutUrl="/login"
        routerPush={(to) => router.navigate({ href: to })}
        routerReplace={(to) => router.navigate({ href: to, replace: true })}
      >
        <App />
      </ClerkProvider>
    </ErrorBoundary>
  </StrictMode>,
);
