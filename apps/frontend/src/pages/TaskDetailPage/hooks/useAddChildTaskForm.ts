import { revalidateLogic, useForm } from "@tanstack/react-form";
import * as v from "valibot";
import { taskTitleSchema } from "@/schema/taskTitleSchema.ts";

export const useAddChildTaskForm = (onAdd: (title: string) => void) => {
  const form = useForm({
    defaultValues: { title: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: taskTitleSchema },
    onSubmit: ({ value }) => {
      onAdd(v.parse(taskTitleSchema, value).title);
      form.reset();
    },
  });

  return { form };
};
