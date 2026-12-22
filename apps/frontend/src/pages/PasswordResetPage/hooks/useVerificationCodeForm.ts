import { useRef, useState } from "react";
import { useSignIn } from "@clerk/react";
import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import {
  verificationCodeSchema,
  type VerificationCodeValues,
} from "@/schema/verificationCodeSchema.ts";
import type { CodeFieldHandle } from "@/ui/CodeField/index.tsx";
import { finalizeSignIn } from "@/utils/finalizeSignIn.ts";
import { passwordResetErrorMessage } from "../passwordResetErrorMessage.ts";

const defaultValues: VerificationCodeValues = { code: "" };

const resendErrorMessage = "確認コードを再送できませんでした。時間をおいて再度お試しください。";

type UseVerificationCodeFormOptions = {
  onVerified: () => void;
  onRestart: () => void;
};

export const useVerificationCodeForm = ({
  onVerified,
  onRestart,
}: UseVerificationCodeFormOptions) => {
  const { signIn } = useSignIn();
  const { showSnackbar } = useSnackbar();
  const [isResending, setIsResending] = useState(false);
  const codeFieldRef = useRef<CodeFieldHandle>(null);

  const verify = async ({ code }: VerificationCodeValues) => {
    const { error } = await signIn.resetPasswordEmailCode.verifyCode({ code });
    if (error) {
      return error;
    }
    if (signIn.status === "needs_new_password") {
      onVerified();
      return null;
    }
    return finalizeSignIn(signIn);
  };

  const onSubmit = async (values: VerificationCodeValues, resetForm: () => void) => {
    const error = await verify(values);
    if (error) {
      showSnackbar({ status: "error", message: passwordResetErrorMessage(error) });
      resetForm();
      codeFieldRef.current?.focus();
    }
  };

  const resend = async () => {
    setIsResending(true);
    const { error } = await signIn.resetPasswordEmailCode
      .sendCode()
      .finally(() => setIsResending(false));
    if (error) {
      showSnackbar({
        status: "error",
        message: passwordResetErrorMessage(error, resendErrorMessage),
      });
      return;
    }
    showSnackbar({ status: "success", message: "確認コードを再送しました。" });
  };

  const restart = async () => {
    await signIn.reset();
    onRestart();
  };

  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: verificationCodeSchema },
    onSubmit: ({ value, formApi }) => onSubmit(value, () => formApi.reset()),
  });

  const isPending = useStore(form.store, (state) => state.isSubmitting);

  const autoSubmit = () => {
    if (!form.state.isSubmitting) {
      void form.handleSubmit();
    }
  };

  return {
    form,
    isPending,
    codeFieldRef,
    autoSubmit,
    email: signIn.identifier,
    resend,
    isResending,
    restart,
  };
};
