import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import { loginSchema, type LoginValues } from "../schema/loginSchema.ts";

const defaultValues: LoginValues = { email: "", password: "" };

export const useLoginForm = () => {
  const onSubmit = (values: LoginValues) => {
    console.log("Form submitted with values:", values);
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
