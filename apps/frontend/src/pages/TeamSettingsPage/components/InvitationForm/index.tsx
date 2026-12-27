import { useId } from "react";
import { Form } from "react-aria-components";
import type { MemberList } from "@/api/members.ts";
import { Button } from "@/ui/Button/index.tsx";
import { TextField } from "@/ui/TextField/index.tsx";
import { useInvitationForm } from "../../hooks/useInvitationForm.ts";
import styles from "./index.module.css";

type InvitationFormProps = {
  workspaceId: string;
  seats: MemberList["seats"];
};

export const InvitationForm = ({ workspaceId, seats }: InvitationFormProps) => {
  const headingId = useId();
  const { form, isPending } = useInvitationForm(workspaceId);
  const isFull = seats.used >= seats.limit;

  return (
    <section aria-labelledby={headingId} className={styles["invitation-section"]}>
      <div className={styles.header}>
        <h2 id={headingId} className={styles.heading}>
          メンバーを招待
        </h2>
        <p className={styles.seats}>
          {seats.used} / {seats.limit} 人（招待中を含む）
        </p>
      </div>
      <Form
        className={styles["invitation-form"]}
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
              description={
                isFull
                  ? `定員の ${seats.limit} 人に達しているため、招待できません。`
                  : "招待メールは送られません。このメールアドレスで登録・ログインすると参加できることを、相手に伝えてください。"
              }
              autoComplete="off"
              isRequired
              isDisabled={isFull}
              value={field.state.value}
              onChange={field.handleChange}
              onBlur={field.handleBlur}
              isInvalid={!field.state.meta.isValid}
              errorMessage={field.state.meta.errors[0]?.message}
            />
          )}
        </form.Field>
        <Button type="submit" isPending={isPending} isDisabled={isFull} className={styles.submit}>
          招待する
        </Button>
      </Form>
    </section>
  );
};
