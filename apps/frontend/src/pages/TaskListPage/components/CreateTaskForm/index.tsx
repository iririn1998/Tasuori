import { Form } from "react-aria-components";
import { useTaskTitleForm } from "@/hooks/useTaskTitleForm.ts";
import { Button } from "@/ui/Button/index.tsx";
import { TextField } from "@/ui/TextField/index.tsx";
import styles from "./index.module.css";

type CreateTaskFormProps = {
  isDisabled: boolean;
  onCreate: (title: string) => void;
  onCancel: () => void;
};

export const CreateTaskForm = ({ isDisabled, onCreate, onCancel }: CreateTaskFormProps) => {
  const { form } = useTaskTitleForm(onCreate);

  return (
    <Form
      className={styles["create-form"]}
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
            label="タスク名"
            autoComplete="off"
            autoFocus
            isRequired
            value={field.state.value}
            onChange={field.handleChange}
            onBlur={field.handleBlur}
            isInvalid={!field.state.meta.isValid}
            errorMessage={field.state.meta.errors[0]?.message}
          />
        )}
      </form.Field>
      <div className={styles.actions}>
        <Button variant="secondary" onPress={onCancel}>
          キャンセル
        </Button>
        <Button type="submit" isDisabled={isDisabled}>
          作成する
        </Button>
      </div>
    </Form>
  );
};
