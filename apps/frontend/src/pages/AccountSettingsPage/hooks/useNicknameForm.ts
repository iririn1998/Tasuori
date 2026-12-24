import { useUser } from "@clerk/react";
import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import * as v from "valibot";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { nicknameSchema, type NicknameValues } from "@/schema/nicknameSchema.ts";

export const useNicknameForm = () => {
  const { user } = useUser();
  const { showSnackbar } = useSnackbar();
  const defaultValues: NicknameValues = { nickname: user?.firstName ?? "" };

  const onSubmit = async ({ nickname }: NicknameValues) => {
    try {
      await user?.update({ firstName: nickname });
      showSnackbar({ status: "success", message: "ユーザー名を変更しました。" });
    } catch {
      showSnackbar({
        status: "error",
        message: "ユーザー名を変更できませんでした。時間をおいて再度お試しください。",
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
