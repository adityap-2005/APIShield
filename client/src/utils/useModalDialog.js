import { useLayoutEffect, useRef } from "react";

export function useModalDialog(isOpen) {
  const dialogRef = useRef(null);

  useLayoutEffect(() => {
    if (!isOpen || !dialogRef.current) return;
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    dialog.showModal();
    dialog.querySelector("[data-dialog-initial-focus]")?.focus();

    return () => {
      if (dialog.open) dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, [isOpen]);

  return dialogRef;
}
