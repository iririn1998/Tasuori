import { useState } from "react";
import {
  FieldError,
  Input,
  Label,
  Text,
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
  type ValidationResult,
} from "react-aria-components";
import { IconButton } from "@/ui/IconButton/index.tsx";
import EyeIcon from "@/assets/eye.svg?react";
import EyeOffIcon from "@/assets/eye-off.svg?react";
import styles from "./index.module.css";

type TextFieldProps = Omit<AriaTextFieldProps, "children" | "className" | "style"> & {
  label: string;
  description?: string;
  errorMessage?: string | ((validation: ValidationResult) => string);
};

export const TextField = ({
  label,
  description,
  errorMessage,
  type,
  isDisabled,
  ...props
}: TextFieldProps) => {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const isPassword = type === "password";

  return (
    <AriaTextField
      {...props}
      type={isPassword && isPasswordVisible ? "text" : type}
      isDisabled={isDisabled}
      className={styles["text-field"]}
    >
      <Label className={styles.label}>{label}</Label>
      <div className={styles.control}>
        <Input className={styles.input} />
        {isPassword && (
          <div className={styles.toggle}>
            <IconButton
              icon={isPasswordVisible ? EyeOffIcon : EyeIcon}
              aria-label={isPasswordVisible ? "パスワードを隠す" : "パスワードを表示する"}
              variant="tertiary"
              size="small"
              isDisabled={isDisabled}
              onPress={() => setIsPasswordVisible(!isPasswordVisible)}
            />
          </div>
        )}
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
