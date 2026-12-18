import { revalidateLogic, useForm } from "@tanstack/react-form";
import { loginSchema, type LoginValues } from "../schema/loginSchema.ts";

const defaultValues: LoginValues = { email: "", password: "" };

export const useLoginForm = (onSubmit?: (values: LoginValues) => void | Promise<void>) =>
  useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: loginSchema },
    onSubmit: ({ value }) => onSubmit?.(value),
  });
