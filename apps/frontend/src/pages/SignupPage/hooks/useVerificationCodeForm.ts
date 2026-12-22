import { useRef, useState } from "react";
import { useSignUp } from "@clerk/react";
import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import {
  verificationCodeSchema,
  type VerificationCodeValues,
} from "@/schema/verificationCodeSchema.ts";
import type { CodeFieldHandle } from "@/ui/CodeField/index.tsx";
import { finalizeSignUp } from "../finalizeSignUp.ts";
import { signUpErrorMessage } from "../signUpErrorMessage.ts";

const defaultValues: VerificationCodeValues = { code: "" };

const resendErrorMessage = "確認コードを再送できませんでした。時間をおいて再度お試しください。";

type UseVerificationCodeFormOptions = {
  onRestart: () => void;
};

export const useVerificationCodeForm = ({ onRestart }: UseVerificationCodeFormOptions) => {
  const { signUp } = useSignUp();
  const { showSnackbar } = useSnackbar();
  const [isResending, setIsResending] = useState(false);
  const codeFieldRef = useRef<CodeFieldHandle>(null);

  const verify = async ({ code }: VerificationCodeValues) => {
    const { error } = await signUp.verifications.verifyEmailCode({ code });
    if (error) {
      return error;
    }
    return finalizeSignUp(signUp);
  };

  const onSubmit = async (values: VerificationCodeValues, resetForm: () => void) => {
    const error = await verify(values);
    if (error) {
      showSnackbar({ status: "error", message: signUpErrorMessage(error) });
      resetForm();
      codeFieldRef.current?.focus();
    }
  };

  const resend = async () => {
    setIsResending(true);
    const { error } = await signUp.verifications
      .sendEmailCode()
      .finally(() => setIsResending(false));
    if (error) {
      showSnackbar({ status: "error", message: signUpErrorMessage(error, resendErrorMessage) });
      return;
    }
    showSnackbar({ status: "success", message: "確認コードを再送しました。" });
  };

  const restart = async () => {
    await signUp.reset();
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
    email: signUp.emailAddress,
    resend,
    isResending,
    restart,
  };
};
