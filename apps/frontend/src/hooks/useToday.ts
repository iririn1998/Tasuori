import { useSyncExternalStore } from "react";

const CHECK_INTERVAL = 60_000;

const subscribe = (onChange: () => void) => {
  const id = setInterval(onChange, CHECK_INTERVAL);
  return () => clearInterval(id);
};

const getToday = () => {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((value) => String(value).padStart(2, "0"))
    .join("-");
};

export const useToday = () => useSyncExternalStore(subscribe, getToday);
