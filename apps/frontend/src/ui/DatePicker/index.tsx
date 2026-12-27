import { useId } from "react";
import { CalendarIcon } from "lucide-react";
import { Button, Dialog, DialogTrigger, Popover } from "react-aria-components";
import { CalendarPanel } from "./CalendarPanel/index.tsx";
import styles from "./index.module.css";

type DatePickerProps = {
  label: string;
  value: string | null;
  warning?: string;
  isDisabled?: boolean;
  onChange: (value: string | null) => void;
};

export const DatePicker = ({ label, value, warning, isDisabled, onChange }: DatePickerProps) => {
  const labelId = useId();
  const valueId = useId();
  const warningId = useId();

  return (
    <div className={styles["date-picker"]}>
      <span id={labelId} className={styles.label}>
        {label}
      </span>
      <DialogTrigger>
        <Button
          aria-labelledby={`${valueId} ${labelId}`}
          aria-describedby={warning && warningId}
          data-warning={warning && true}
          isDisabled={isDisabled}
          className={styles.trigger}
        >
          <span id={valueId} className={styles.value}>
            {value?.replaceAll("-", "/") ?? "未設定"}
          </span>
          <CalendarIcon aria-hidden className={styles.icon} />
        </Button>
        <Popover className={styles["date-popover"]}>
          <Dialog aria-labelledby={labelId} className={styles.dialog}>
            {({ close }) => (
              <CalendarPanel
                value={value}
                onChange={(date) => {
                  onChange(date);
                  close();
                }}
              />
            )}
          </Dialog>
        </Popover>
      </DialogTrigger>
      {warning && (
        <p id={warningId} className={styles.warning}>
          {warning}
        </p>
      )}
    </div>
  );
};
