import { useRef, useState } from "react";
import { useSignIn } from "@clerk/react";
import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import * as v from "valibot";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import type { CodeFieldHandle } from "@/ui/CodeField/index.tsx";
import { finalizeSignIn } from "../finalizeSignIn.ts";
import {
  verificationCodeSchema,
  type VerificationCodeValues,
} from "../schema/verificationCodeSchema.ts";
import { signInErrorMessage } from "../signInErrorMessage.ts";

const defaultValues: VerificationCodeValues = { code: "" };

const resendErrorMessage = "確認コードを再送できませんでした。時間をおいて再度お試しください。";

type UseVerificationCodeFormOptions = {
  onRestart: () => void;
};

export const useVerificationCodeForm = ({ onRestart }: UseVerificationCodeFormOptions) => {
  const { signIn } = useSignIn();
  const { showSnackbar } = useSnackbar();
  const [isResending, setIsResending] = useState(false);
  const codeFieldRef = useRef<CodeFieldHandle>(null);

  const verify = async ({ code }: VerificationCodeValues) => {
    const { error } = await signIn.mfa.verifyEmailCode({ code });
    if (error) {
      return error;
    }
    if (signIn.status === "complete") {
      return (await finalizeSignIn(signIn)).error;
    }
    const unsupportedError = new Error(`未対応のログイン状態です: ${signIn.status}`);
    console.error(unsupportedError);
    return unsupportedError;
  };

  const onSubmit = async (values: VerificationCodeValues, resetForm: () => void) => {
    const error = await verify(values);
    if (error) {
      showSnackbar({ status: "error", message: signInErrorMessage(error) });
      resetForm();
      codeFieldRef.current?.focus();
    }
  };

  const resend = async () => {
    setIsResending(true);
    const { error } = await signIn.mfa.sendEmailCode().finally(() => setIsResending(false));
    if (error) {
      showSnackbar({ status: "error", message: signInErrorMessage(error, resendErrorMessage) });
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
    onSubmit: ({ value, formApi }) =>
      onSubmit(v.parse(verificationCodeSchema, value), () => formApi.reset()),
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
