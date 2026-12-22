import { useSignIn } from "@clerk/react";
import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { emailSchema, type EmailValues } from "@/schema/emailSchema.ts";
import { passwordResetErrorMessage } from "../passwordResetErrorMessage.ts";

const defaultValues: EmailValues = { email: "" };

type UseEmailFormOptions = {
  onCodeSent: () => void;
};

export const useEmailForm = ({ onCodeSent }: UseEmailFormOptions) => {
  const { signIn } = useSignIn();
  const { showSnackbar } = useSnackbar();

  const sendCode = async ({ email }: EmailValues) => {
    const { error } = await signIn.create({ identifier: email });
    if (error) {
      return error;
    }
    const { error: sendError } = await signIn.resetPasswordEmailCode.sendCode();
    if (!sendError) {
      onCodeSent();
    }
    return sendError;
  };

  const onSubmit = async (values: EmailValues) => {
    const error = await sendCode(values);
    if (error) {
      showSnackbar({ status: "error", message: passwordResetErrorMessage(error) });
    }
  };

  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: emailSchema },
    onSubmit: ({ value }) => onSubmit(value),
  });

  const isPending = useStore(form.store, (state) => state.isSubmitting);

  return { form, isPending };
};
