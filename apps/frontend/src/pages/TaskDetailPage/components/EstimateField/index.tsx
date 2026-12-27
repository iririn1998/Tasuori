import { TextField } from "@/ui/TextField/index.tsx";
import { useDraftField } from "../../hooks/useDraftField.ts";
import { estimateSchema } from "../../schema/estimateSchema.ts";

type EstimateFieldProps = {
  estimate: number | null;
  isDisabled: boolean;
  onSave: (estimate: number | null) => void;
};

export const EstimateField = ({ estimate, isDisabled, onSave }: EstimateFieldProps) => {
  const { fieldProps, errorMessage } = useDraftField({
    value: String(estimate ?? ""),
    schema: estimateSchema,
    onSave,
  });

  return (
    <TextField
      {...fieldProps}
      label="工数（人日）"
      inputMode="decimal"
      isDisabled={isDisabled}
      errorMessage={errorMessage}
    />
  );
};
