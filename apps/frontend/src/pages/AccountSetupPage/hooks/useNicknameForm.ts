import { useUser } from "@clerk/react";
import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import * as v from "valibot";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { nicknameSchema, type NicknameValues } from "../schema/nicknameSchema.ts";

const defaultValues: NicknameValues = { nickname: "" };

export const useNicknameForm = () => {
  const { user } = useUser();
  const { showSnackbar } = useSnackbar();

  const onSubmit = async ({ nickname }: NicknameValues) => {
    try {
      // 更新が useUser に反映されると、account-setup のルートがホームへリダイレクトする
      await user?.update({ firstName: nickname });
    } catch {
      showSnackbar({
        status: "error",
        message: "ユーザー名を設定できませんでした。時間をおいて再度お試しください。",
      });
    }
  };

  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: nicknameSchema },
    onSubmit: ({ value }) => onSubmit(v.parse(nicknameSchema, value)),
  });

  const isPending = useStore(form.store, (state) => state.isSubmitting);

  return { form, isPending };
};
