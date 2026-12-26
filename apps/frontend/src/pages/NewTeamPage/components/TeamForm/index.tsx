import { Form } from "react-aria-components";
import { Button } from "@/ui/Button/index.tsx";
import { TextField } from "@/ui/TextField/index.tsx";
import { useTeamForm } from "../../hooks/useTeamForm.ts";
import styles from "./index.module.css";

export const TeamForm = () => {
  const { form, isPending } = useTeamForm();

  return (
    <Form
      className={styles["team-form"]}
      validationBehavior="aria"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="name">
        {(field) => (
          <TextField
            name={field.name}
            label="チーム名"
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
      <form.Field name="idPrefix">
        {(field) => (
          <TextField
            name={field.name}
            label="ID の接頭辞"
            description="タスクの ID の先頭に付く英字 2〜5 文字です（例: TSK-12 の TSK）。"
            autoComplete="off"
            isRequired
            value={field.state.value}
            onChange={field.handleChange}
            onBlur={field.handleBlur}
            isInvalid={!field.state.meta.isValid}
            errorMessage={field.state.meta.errors[0]?.message}
          />
        )}
      </form.Field>
      <Button type="submit" isPending={isPending} className={styles.submit}>
        作成する
      </Button>
    </Form>
  );
};
