import { useId } from "react";
import { Form } from "react-aria-components";
import { VERIFICATION_CODE_LENGTH } from "@/schema/verificationCodeSchema.ts";
import { Button } from "@/ui/Button/index.tsx";
import { CodeField } from "@/ui/CodeField/index.tsx";
import { TextButton } from "@/ui/TextButton/index.tsx";
import {
  useVerificationCodeForm,
  type UseVerificationCodeFormOptions,
} from "./hooks/useVerificationCodeForm.ts";
import styles from "./index.module.css";

type VerificationCodeFormProps = UseVerificationCodeFormOptions & {
  email: string;
  // 確認コードが必要な理由。文の先頭に付ける
  reason?: string;
  onRestart: () => Promise<void>;
};

export const VerificationCodeForm = ({
  email,
  reason,
  onRestart,
  ...options
}: VerificationCodeFormProps) => {
  const headingId = useId();
  const descriptionId = useId();
  const { form, isPending, codeFieldRef, autoSubmit, resend, isResending } =
    useVerificationCodeForm(options);

  return (
    <section className={styles["verification-card"]} aria-labelledby={headingId}>
      <h1 id={headingId} className={styles.heading}>
        確認コードの入力
      </h1>
      <p id={descriptionId} className={styles.description}>
        {reason}
        {email} に確認コードを送信しました。メールに記載された {VERIFICATION_CODE_LENGTH}{" "}
        桁のコードを入力してください。入力すると自動で確認します。
      </p>
      <Form
        className={styles["verification-form"]}
        validationBehavior="aria"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Field name="code">
          {(field) => (
            <CodeField
              ref={codeFieldRef}
              label="確認コード"
              length={VERIFICATION_CODE_LENGTH}
              aria-describedby={descriptionId}
              autoFocus
              value={field.state.value}
              onChange={field.handleChange}
              onComplete={autoSubmit}
              onBlur={field.handleBlur}
              isInvalid={!field.state.meta.isValid}
              errorMessage={field.state.meta.errors[0]?.message}
            />
          )}
        </form.Field>
        <Button type="submit" isPending={isPending} className={styles.submit}>
          確認する
        </Button>
        <div className={styles.actions}>
          <TextButton isPending={isResending} isDisabled={isPending} onPress={() => void resend()}>
            コードを再送する
          </TextButton>
          <TextButton isDisabled={isPending || isResending} onPress={() => void onRestart()}>
            最初からやり直す
          </TextButton>
        </div>
      </Form>
    </section>
  );
};
