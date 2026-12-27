import { Form } from "react-aria-components";
import { Button } from "@/ui/Button/index.tsx";
import { TextField } from "@/ui/TextField/index.tsx";
import { isComposing } from "@/utils/isComposing.ts";
import { useAddChildTaskForm } from "../../hooks/useAddChildTaskForm.ts";
import styles from "./index.module.css";

type AddChildTaskFormProps = {
  isDisabled: boolean;
  onAdd: (title: string) => void;
  onClose: () => void;
};

export const AddChildTaskForm = ({ isDisabled, onAdd, onClose }: AddChildTaskFormProps) => {
  const { form } = useAddChildTaskForm(onAdd);

  return (
    <Form
      className={styles["add-form"]}
      validationBehavior="aria"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="title">
        {(field) => (
          <TextField
            name={field.name}
            label="子タスク名"
            autoComplete="off"
            autoFocus
            isRequired
            value={field.state.value}
            onChange={field.handleChange}
            onBlur={field.handleBlur}
            onKeyDown={(event) => {
              if (event.key === "Escape" && !isComposing(event.nativeEvent)) {
                onClose();
              }
            }}
            isInvalid={!field.state.meta.isValid}
            errorMessage={field.state.meta.errors[0]?.message}
          />
        )}
      </form.Field>
      <div className={styles.actions}>
        <Button type="submit" isDisabled={isDisabled}>
          追加する
        </Button>
        <Button variant="secondary" onPress={onClose}>
          閉じる
        </Button>
      </div>
    </Form>
  );
};
