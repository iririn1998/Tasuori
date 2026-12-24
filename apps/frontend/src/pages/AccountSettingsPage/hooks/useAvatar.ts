import { useState } from "react";
import { useUser } from "@clerk/react";
import * as v from "valibot";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { avatarSchema } from "../schema/avatarSchema.ts";

export const useAvatar = () => {
  const { user } = useUser();
  const { showSnackbar } = useSnackbar();
  const [isUploading, setIsUploading] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  const upload = async (file: File) => {
    const { success, issues } = v.safeParse(avatarSchema, file);
    if (!success) {
      showSnackbar({ status: "error", message: issues[0].message });
      return;
    }
    setIsUploading(true);
    try {
      await user?.setProfileImage({ file });
      showSnackbar({ status: "success", message: "アイコンを変更しました。" });
    } catch {
      showSnackbar({
        status: "error",
        message: "アイコンを変更できませんでした。時間をおいて再度お試しください。",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const remove = async () => {
    setIsRemoving(true);
    try {
      await user?.setProfileImage({ file: null });
      showSnackbar({ status: "success", message: "アイコンの画像を削除しました。" });
    } catch {
      showSnackbar({
        status: "error",
        message: "アイコンの画像を削除できませんでした。時間をおいて再度お試しください。",
      });
    } finally {
      setIsRemoving(false);
    }
  };

  return {
    imageUrl: user?.imageUrl,
    hasImage: user?.hasImage ?? false,
    upload,
    isUploading,
    remove,
    isRemoving,
  };
};
