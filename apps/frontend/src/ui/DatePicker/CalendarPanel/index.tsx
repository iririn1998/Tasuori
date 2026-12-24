import { parseDate } from "@internationalized/date";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Calendar, CalendarCell, CalendarGrid, CalendarHeading } from "react-aria-components";
import { Button } from "@/ui/Button/index.tsx";
import { IconButton } from "@/ui/IconButton/index.tsx";
import styles from "./index.module.css";

type CalendarPanelProps = {
  value: string | null;
  onChange: (value: string | null) => void;
};

export const CalendarPanel = ({ value, onChange }: CalendarPanelProps) => {
  return (
    <>
      <Calendar
        autoFocus
        value={value === null ? null : parseDate(value)}
        onChange={(date) => onChange(date.toString())}
      >
        <header className={styles["calendar-header"]}>
          <IconButton slot="previous" icon={ChevronLeftIcon} variant="tertiary" size="small" />
          <CalendarHeading className={styles.heading} />
          <IconButton slot="next" icon={ChevronRightIcon} variant="tertiary" size="small" />
        </header>
        <CalendarGrid className={styles["calendar-grid"]}>
          {(date) => <CalendarCell date={date} className={styles["calendar-cell"]} />}
        </CalendarGrid>
      </Calendar>
      {value !== null && (
        <Button variant="secondary" onPress={() => onChange(null)}>
          未設定に戻す
        </Button>
      )}
    </>
  );
};
