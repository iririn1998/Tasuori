import { Form } from "react-aria-components";
import { AuthCard } from "@/components/AuthCard/index.tsx";
import { Button } from "@/ui/Button/index.tsx";
import { TextField } from "@/ui/TextField/index.tsx";
import { useNicknameForm } from "../../hooks/useNicknameForm.ts";
import styles from "./index.module.css";

export const NicknameForm = () => {
  const { form, isPending } = useNicknameForm();

  return (
    <AuthCard
      title="ユーザー名の設定"
      description="Tasuori で表示するユーザー名を入力してください。"
    >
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
        <Button type="submit" isPending={isPending} className={styles.submit}>
          設定する
        </Button>
      </Form>
    </AuthCard>
  );
};
