import { useId } from "react";
import { Form } from "react-aria-components";
import { Button } from "@/ui/Button/index.tsx";
import { TextField } from "@/ui/TextField/index.tsx";
import { useNicknameForm } from "../../hooks/useNicknameForm.ts";
import styles from "./index.module.css";

export const NicknameForm = () => {
  const headingId = useId();
  const { form, isPending } = useNicknameForm();

  return (
    <section className={styles["nickname-card"]} aria-labelledby={headingId}>
      <h1 id={headingId} className={styles.heading}>
        ユーザー名の設定
      </h1>
      <p className={styles.description}>Tasuori で表示するユーザー名を入力してください。</p>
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
    </section>
  );
};
