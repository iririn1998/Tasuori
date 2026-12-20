import { useSignIn } from "@clerk/react";
import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import { useSnackbar } from "@/hooks/useSnackbar.ts";
import { finalizeSignIn } from "../finalizeSignIn.ts";
import { loginSchema, type LoginValues } from "../schema/loginSchema.ts";
import { signInErrorMessage } from "../signInErrorMessage.ts";

const defaultValues: LoginValues = { email: "", password: "" };

export const useLoginForm = () => {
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
    return new Error(`未対応のログイン状態です: ${signIn.status}`);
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
