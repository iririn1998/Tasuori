import { useState } from "react";
import type { UserResource } from "@clerk/react/types";
import * as v from "valibot";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { avatarSchema } from "../schema/avatarSchema.ts";

export const useAvatar = (user: UserResource) => {
  const { showSnackbar } = useSnackbar();
  const [isChanging, setIsChanging] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  const changeAvatar = async (file: File) => {
    const result = v.safeParse(avatarSchema, file);
    if (!result.success) {
      showSnackbar({ status: "error", message: result.issues[0].message });
      return;
    }
    setIsChanging(true);
    try {
      await user.setProfileImage({ file });
      showSnackbar({ status: "success", message: "アイコン画像を変更しました。" });
    } catch {
      showSnackbar({
        status: "error",
        message:
          "アイコン画像を変更できませんでした。別の画像を選ぶか、時間をおいて再度お試しください。",
      });
    } finally {
      setIsChanging(false);
    }
  };

  const removeAvatar = async () => {
    setIsRemoving(true);
    try {
      await user.setProfileImage({ file: null });
      showSnackbar({ status: "success", message: "アイコン画像を削除しました。" });
    } catch {
      showSnackbar({
        status: "error",
        message: "アイコン画像を削除できませんでした。時間をおいて再度お試しください。",
      });
    } finally {
      setIsRemoving(false);
    }
  };

  return { changeAvatar, isChanging, removeAvatar, isRemoving };
};
