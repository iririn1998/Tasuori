import type { SnackbarVariant } from "./index.tsx";

type IconProps = {
  className?: string;
};

const SuccessIcon = ({ className }: IconProps) => {
  return (
    <svg
      viewBox="0 0 20 20"
      width="20"
      height="20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="10" cy="10" r="8.25" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M6.75 10.25 9 12.5l4.5-4.75"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

const WarningIcon = ({ className }: IconProps) => {
  return (
    <svg
      viewBox="0 0 20 20"
      width="20"
      height="20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M8.72 3.38a1.5 1.5 0 0 1 2.56 0l6.28 10.75A1.5 1.5 0 0 1 16.28 16.4H3.72a1.5 1.5 0 0 1-1.28-2.27L8.72 3.38Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M10 7.5v3.75" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="10" cy="13.75" r="0.9" fill="currentColor" />
    </svg>
  );
};

const ErrorIcon = ({ className }: IconProps) => {
  return (
    <svg
      viewBox="0 0 20 20"
      width="20"
      height="20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="10" cy="10" r="8.25" stroke="currentColor" strokeWidth="1.75" />
      <path d="M10 6.25v4.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="10" cy="13.5" r="0.9" fill="currentColor" />
    </svg>
  );
};

export const StatusIcon = ({
  variant,
  className,
}: {
  variant: SnackbarVariant;
  className?: string;
}) => {
  switch (variant) {
    case "success":
      return <SuccessIcon className={className} />;
    case "warning":
      return <WarningIcon className={className} />;
    case "error":
      return <ErrorIcon className={className} />;
  }
};

export const CloseIcon = ({ className }: IconProps) => {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
};
