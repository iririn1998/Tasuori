import { useSignIn } from "@clerk/react";
import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { finalizeSignIn } from "../finalizeSignIn.ts";
import { loginSchema, type LoginValues } from "../schema/loginSchema.ts";
import { signInErrorMessage } from "../signInErrorMessage.ts";

const defaultValues: LoginValues = { email: "", password: "" };

type UseLoginFormOptions = {
  onVerificationRequired: () => void;
};

export const useLoginForm = ({ onVerificationRequired }: UseLoginFormOptions) => {
  const { signIn } = useSignIn();
  const { showSnackbar } = useSnackbar();

  const signInWithPassword = async ({ email, password }: LoginValues) => {
    const { error } = await signIn.password({ emailAddress: email, password });
    if (error) {
      return error;
    }
    if (signIn.status === "complete") {
      return (await finalizeSignIn(signIn)).error;
    }
    const canVerifyByEmail = signIn.supportedSecondFactors.some(
      (factor) => factor.strategy === "email_code",
    );
    if (signIn.status === "needs_client_trust" && canVerifyByEmail) {
      const { error: sendError } = await signIn.mfa.sendEmailCode();
      if (!sendError) {
        onVerificationRequired();
      }
      return sendError;
    }
    const unsupportedError = new Error(`未対応のログイン状態です: ${signIn.status}`);
    console.error(unsupportedError);
    return unsupportedError;
  };

  const onSubmit = async (values: LoginValues) => {
    const error = await signInWithPassword(values);
    if (error) {
      showSnackbar({ status: "error", message: signInErrorMessage(error) });
    }
  };

  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: loginSchema },
    onSubmit: ({ value }) => onSubmit(value),
  });

  const isPending = useStore(form.store, (state) => state.isSubmitting);

  return { form, isPending };
};
