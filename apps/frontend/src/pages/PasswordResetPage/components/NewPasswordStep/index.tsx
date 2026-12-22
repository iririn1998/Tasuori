import { useId } from "react";
import { Form } from "react-aria-components";
import { PASSWORD_MIN_LENGTH } from "@/schema/newPasswordSchema.ts";
import { Button } from "@/ui/Button/index.tsx";
import { TextField } from "@/ui/TextField/index.tsx";
import { useNewPasswordForm } from "../../hooks/useNewPasswordForm.ts";
import styles from "./index.module.css";

export const NewPasswordStep = () => {
  const headingId = useId();
  const { form, isPending } = useNewPasswordForm();

  return (
    <section className={styles["password-reset-card"]} aria-labelledby={headingId}>
      <h1 id={headingId} className={styles.heading}>
        新しいパスワードの設定
      </h1>
      <Form
        className={styles["password-reset-form"]}
        validationBehavior="aria"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Field name="password">
          {(field) => (
            <TextField
              name={field.name}
              type="password"
              label="新しいパスワード"
              description={`${PASSWORD_MIN_LENGTH} 文字以上で入力してください。`}
              autoComplete="new-password"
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
    </section>
  );
};
