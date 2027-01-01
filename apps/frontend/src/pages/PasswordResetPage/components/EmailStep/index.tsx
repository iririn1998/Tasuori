import { Form } from "react-aria-components";
import { AuthCard } from "@/components/AuthCard/index.tsx";
import { Button } from "@/ui/Button/index.tsx";
import { TextField } from "@/ui/TextField/index.tsx";
import { useEmailForm } from "../../hooks/useEmailForm.ts";
import styles from "./index.module.css";

type EmailStepProps = {
  onCodeSent: () => void;
};

export const EmailStep = ({ onCodeSent }: EmailStepProps) => {
  const { form, isPending } = useEmailForm({ onCodeSent });

  return (
    <AuthCard
      title="パスワードの再設定"
      description="登録したメールアドレスを入力してください。再設定に必要な確認コードを送信します。"
    >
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
    </AuthCard>
  );
};
