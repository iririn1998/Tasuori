import { LogOutIcon } from "lucide-react";
import { ConfirmDialog } from "@/ui/ConfirmDialog/index.tsx";
import { IconButton } from "@/ui/IconButton/index.tsx";
import { useLogout } from "../../hooks/useLogout.ts";

export const LogoutButton = () => {
  const { requestLogout, logout, cancelLogout, unsentCount, isSigningOut } = useLogout();

  return (
    <>
      <IconButton
        icon={LogOutIcon}
        aria-label="ログアウト"
        variant="tertiary"
        isPending={isSigningOut}
        onPress={() => void requestLogout()}
      />
      <ConfirmDialog
        title="ログアウトしますか？"
        confirmLabel="ログアウトする"
        isOpen={unsentCount > 0}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            cancelLogout();
          }
        }}
        onConfirm={() => void logout()}
      >
        {`まだサーバーに保存されていない変更が ${unsentCount} 件あります。ログアウトすると、これらの変更は破棄されます。`}
      </ConfirmDialog>
    </>
  );
};
