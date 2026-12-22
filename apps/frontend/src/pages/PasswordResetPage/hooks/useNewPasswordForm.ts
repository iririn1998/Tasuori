import { useSignIn } from "@clerk/react";
import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { newPasswordSchema, type NewPasswordValues } from "@/schema/newPasswordSchema.ts";
import { finalizeSignIn } from "@/utils/finalizeSignIn.ts";
import { passwordResetErrorMessage } from "../passwordResetErrorMessage.ts";

const defaultValues: NewPasswordValues = { password: "" };

const signInFailedMessage =
  "パスワードを再設定しましたが、ログインできませんでした。ログイン画面からログインしてください。";

export const useNewPasswordForm = () => {
  const { signIn } = useSignIn();
  const { showSnackbar } = useSnackbar();

  const onSubmit = async ({ password }: NewPasswordValues) => {
    const { error } = await signIn.resetPasswordEmailCode.submitPassword({
      password,
      signOutOfOtherSessions: true,
    });
    if (error) {
      showSnackbar({ status: "error", message: passwordResetErrorMessage(error) });
      return;
    }
    const signInError = await finalizeSignIn(signIn);
    if (signInError) {
      showSnackbar({ status: "error", message: signInFailedMessage });
    }
  };

  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: newPasswordSchema },
    onSubmit: ({ value }) => onSubmit(value),
  });

  const isPending = useStore(form.store, (state) => state.isSubmitting);

  return { form, isPending };
};
