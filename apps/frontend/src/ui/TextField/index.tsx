import {
  FieldError,
  Input,
  Label,
  Text,
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
  type ValidationResult,
} from "react-aria-components";
import styles from "./index.module.css";

type TextFieldProps = Omit<AriaTextFieldProps, "children" | "className" | "style"> & {
  label: string;
  description?: string;
  errorMessage?: string | ((validation: ValidationResult) => string);
};

export const TextField = ({ label, description, errorMessage, ...props }: TextFieldProps) => {
  return (
    <AriaTextField {...props} className={styles["text-field"]}>
      <Label className={styles.label}>{label}</Label>
      <div className={styles.control}>
        <Input className={styles.input} />
      </div>
      {description && (
        <Text slot="description" className={styles.description}>
          {description}
        </Text>
      )}
      <FieldError className={styles.error}>{errorMessage}</FieldError>
    </AriaTextField>
  );
};
