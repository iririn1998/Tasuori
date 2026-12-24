const typingTargets = [
  'input:not([type="checkbox"])',
  "textarea",
  "[contenteditable]",
  '[role="listbox"]',
  '[role="dialog"]',
  '[role="alertdialog"]',
].join(",");

export const isTypingTarget = (target: EventTarget | null) =>
  target instanceof Element && target.closest(typingTargets) !== null;
