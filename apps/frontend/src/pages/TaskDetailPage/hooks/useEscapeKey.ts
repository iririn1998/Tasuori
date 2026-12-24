import { useEffect, useEffectEvent } from "react";
import { isTypingTarget } from "@/utils/isTypingTarget.ts";

export const useEscapeKey = (onEscape: () => void) => {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === "Escape" && !event.defaultPrevented && !isTypingTarget(event.target)) {
      onEscape();
    }
  });

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);
};
