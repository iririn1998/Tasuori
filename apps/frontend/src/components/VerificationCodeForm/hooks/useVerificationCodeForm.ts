import { useRef, useState } from "react";
import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import {
  verificationCodeSchema,
  type VerificationCodeValues,
} from "@/schema/verificationCodeSchema.ts";
import type { CodeFieldHandle } from "@/ui/CodeField/index.tsx";

const defaultValues: VerificationCodeValues = { code: "" };

const resendErrorMessage = "確認コードを再送できませんでした。時間をおいて再度お試しください。";

export type UseVerificationCodeFormOptions = {
  // どちらも、失敗したらエラーを返す
  verify: (values: VerificationCodeValues) => Promise<Error | null>;
  sendCode: () => Promise<Error | null>;
  errorMessageOf: (error: Error, fallback?: string) => string;
};

export const useVerificationCodeForm = ({
  verify,
  sendCode,
  errorMessageOf,
}: UseVerificationCodeFormOptions) => {
  const { showSnackbar } = useSnackbar();
  const [isResending, setIsResending] = useState(false);
  const codeFieldRef = useRef<CodeFieldHandle>(null);

  const onSubmit = async (values: VerificationCodeValues, resetForm: () => void) => {
    const error = await verify(values);
    if (error) {
      showSnackbar({ status: "error", message: errorMessageOf(error) });
      resetForm();
      codeFieldRef.current?.focus();
    }
  };

  const resend = async () => {
    setIsResending(true);
    const error = await sendCode().finally(() => setIsResending(false));
    if (error) {
      showSnackbar({ status: "error", message: errorMessageOf(error, resendErrorMessage) });
      return;
    }
    showSnackbar({ status: "success", message: "確認コードを再送しました。" });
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

  return { form, isPending, codeFieldRef, autoSubmit, resend, isResending };
};
