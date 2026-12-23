import { Suspense } from "react";
import { AppRouter } from "./AppRouter.tsx";
import { LoadingPage } from "./pages/LoadingPage/index.tsx";

export const App = () => {
  return (
    <Suspense fallback={<LoadingPage />}>
      <AppRouter />
    </Suspense>
  );
};
