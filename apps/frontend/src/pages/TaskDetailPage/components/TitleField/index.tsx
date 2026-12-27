import { FieldError, TextArea, TextField } from "react-aria-components";
import { taskTitleSchema } from "@/schema/taskTitleSchema.ts";
import { useDraftField } from "../../hooks/useDraftField.ts";
import styles from "./index.module.css";

type TitleFieldProps = {
  title: string;
  isDisabled: boolean;
  onSave: (title: string) => void;
};

export const TitleField = ({ title, isDisabled, onSave }: TitleFieldProps) => {
  const { fieldProps, errorMessage } = useDraftField({
    value: title,
    schema: taskTitleSchema.entries.title,
    onSave,
  });

  return (
    <TextField
      {...fieldProps}
      aria-label="タスク名"
      isDisabled={isDisabled}
      onChange={(value) => fieldProps.onChange(value.replaceAll("\n", " "))}
      className={styles["title-field"]}
    >
      <h1 data-value={fieldProps.value} className={styles.heading}>
        <TextArea rows={1} className={styles.input} />
      </h1>
      <FieldError className={styles.error}>{errorMessage}</FieldError>
    </TextField>
  );
};
