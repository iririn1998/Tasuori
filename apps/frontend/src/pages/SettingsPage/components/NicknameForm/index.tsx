import type { UserResource } from "@clerk/react/types";
import { Form } from "react-aria-components";
import { Button } from "@/ui/Button/index.tsx";
import { TextField } from "@/ui/TextField/index.tsx";
import { useNicknameForm } from "../../hooks/useNicknameForm.ts";
import styles from "./index.module.css";

type NicknameFormProps = {
  user: UserResource;
};

export const NicknameForm = ({ user }: NicknameFormProps) => {
  const { form, isPending } = useNicknameForm(user);

  return (
    <Form
      className={styles["nickname-form"]}
      validationBehavior="aria"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="nickname">
        {(field) => (
          <TextField
            name={field.name}
            label="ユーザー名"
            autoComplete="nickname"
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
        保存する
      </Button>
    </Form>
  );
};
