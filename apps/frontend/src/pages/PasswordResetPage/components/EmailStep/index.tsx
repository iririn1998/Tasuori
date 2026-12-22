import { useId } from "react";
import { Form } from "react-aria-components";
import { Button } from "@/ui/Button/index.tsx";
import { TextField } from "@/ui/TextField/index.tsx";
import { useEmailForm } from "../../hooks/useEmailForm.ts";
import styles from "./index.module.css";

type EmailStepProps = {
  onCodeSent: () => void;
};

export const EmailStep = ({ onCodeSent }: EmailStepProps) => {
  const headingId = useId();
  const { form, isPending } = useEmailForm({ onCodeSent });

  return (
    <section className={styles["password-reset-card"]} aria-labelledby={headingId}>
      <h1 id={headingId} className={styles.heading}>
        パスワードの再設定
      </h1>
      <p className={styles.description}>
        登録したメールアドレスを入力してください。再設定に必要な確認コードを送信します。
      </p>
      <Form
        className={styles["password-reset-form"]}
        validationBehavior="aria"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Field name="email">
          {(field) => (
            <TextField
              name={field.name}
              type="email"
              label="メールアドレス"
              autoComplete="email"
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
          確認コードを送信する
        </Button>
      </Form>
    </section>
  );
};
