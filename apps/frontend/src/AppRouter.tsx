import { use, useEffect } from "react";
import { useAuth, useClerk, useUser } from "@clerk/react";
import { RouterProvider } from "@tanstack/react-router";
import { router } from "./router.ts";

type Clerk = ReturnType<typeof useClerk>;

const clerkReadyPromises = new WeakMap<Clerk, Promise<void>>();

const waitForClerk = (clerk: Clerk): Promise<void> => {
  const existing = clerkReadyPromises.get(clerk);
  if (existing) {
    return existing;
  }

  let settled = false;
  const promise = new Promise<void>((resolve) => {
    const handleStatus = (status: Clerk["status"]) => {
      if (settled || status === "loading") {
        return;
      }
      settled = true;
      clerkReadyPromises.delete(clerk);
      resolve();
      // Clerk のイベント通知ループ中に配列を変更すると後続のリスナーが飛ばされるため、マイクロタスクで解除する
      queueMicrotask(() => {
        clerk.off("status", handleStatus);
      });
    };
    clerk.on("status", handleStatus, { notify: true });
  });

  if (!settled) {
    clerkReadyPromises.set(clerk, promise);
  }
  return promise;
};

export const AppRouter = () => {
  const clerk = useClerk();
  const { status } = clerk;
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const hasNickname = Boolean(user?.firstName);
  const isAuthFailed = status === "error";

  useEffect(() => {
    if (isLoaded || isAuthFailed) {
      void router.invalidate();
    }
  }, [isLoaded, isSignedIn, hasNickname, isAuthFailed]);

  if (status === "loading") {
    use(waitForClerk(clerk));
  }

  return (
    <RouterProvider
      router={router}
      context={{ isSignedIn: isSignedIn ?? false, hasNickname, isAuthFailed }}
    />
  );
};
