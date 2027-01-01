import { useSignUp } from "@clerk/react";
import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { finalizeSignUp } from "@/utils/finalizeAuth.ts";
import { signupSchema, type SignupValues } from "../schema/signupSchema.ts";
import { signUpErrorMessage } from "../signUpErrorMessage.ts";

const defaultValues: SignupValues = { email: "", password: "" };

type UseSignupFormOptions = {
  onVerificationRequired: () => void;
};

export const useSignupForm = ({ onVerificationRequired }: UseSignupFormOptions) => {
  const { signUp } = useSignUp();
  const { showSnackbar } = useSnackbar();

  const signUpWithPassword = async ({ email, password }: SignupValues) => {
    const { error } = await signUp.password({ emailAddress: email, password });
    if (error) {
      return error;
    }
    const needsOnlyEmailVerification =
      signUp.missingFields.length === 0 && signUp.unverifiedFields.includes("email_address");
    if (signUp.status === "missing_requirements" && needsOnlyEmailVerification) {
      const { error: sendError } = await signUp.verifications.sendEmailCode();
      if (!sendError) {
        onVerificationRequired();
      }
      return sendError;
    }
    return finalizeSignUp(signUp);
  };

  const onSubmit = async (values: SignupValues) => {
    const error = await signUpWithPassword(values);
    if (error) {
      showSnackbar({ status: "error", message: signUpErrorMessage(error) });
    }
  };

  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: signupSchema },
    onSubmit: ({ value }) => onSubmit(value),
  });

  const isPending = useStore(form.store, (state) => state.isSubmitting);

  return { form, isPending };
};
