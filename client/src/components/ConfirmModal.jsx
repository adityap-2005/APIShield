/**
 * ConfirmModal.jsx
 *
 * Reusable in-app confirmation modal component replacing browser-native window.confirm() dialogs.
 * Used for all destructive and permission-changing operations.
 */

import { useId } from "react";
import { useModalDialog } from "../utils/useModalDialog";
import { AlertTriangle, Info, ShieldAlert, X } from "lucide-react";

export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title = "Confirm Action",
  description = "Are you sure you want to perform this action?",
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "danger", // "danger" | "warning" | "primary"
  loading = false,
}) {
  const dialogRef = useModalDialog(isOpen);
  const titleId = useId();
  const descriptionId = useId();

  if (!isOpen) return null;

  const iconVariants = {
    danger: (
      <div className="w-9 h-9 rounded-lg bg-red-950/60 border border-red-800/60 flex items-center justify-center text-red-400 shrink-0">
        <AlertTriangle className="w-4 h-4" />
      </div>
    ),
    warning: (
      <div className="w-9 h-9 rounded-lg bg-yellow-950/60 border border-yellow-800/60 flex items-center justify-center text-yellow-400 shrink-0">
        <ShieldAlert className="w-4 h-4" />
      </div>
    ),
    primary: (
      <div className="w-9 h-9 rounded-lg bg-emerald-950/60 border border-emerald-800/60 flex items-center justify-center text-emerald-400 shrink-0">
        <Info className="w-4 h-4" />
      </div>
    ),
  };

  const btnVariants = {
    danger: "bg-red-600 text-white hover:bg-red-500 focus:ring-red-500",
    warning: "bg-yellow-600 text-white hover:bg-yellow-500 focus:ring-yellow-500",
    primary: "bg-[#10b981] hover:bg-emerald-400 text-black font-semibold focus:ring-emerald-500",
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 m-0 h-full w-full max-h-none max-w-none open:flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs overflow-y-auto text-inherit"
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        if (!loading) onClose();
      }}
      onClick={() => !loading && onClose()}
    >
      <div
        className="w-full max-w-md max-h-[calc(100vh-2rem)] flex flex-col bg-[#161b22] border border-white/10 rounded-xl shadow-2xl shadow-black/60 overflow-hidden text-left my-auto animate-in fade-in zoom-in-95 duration-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#1c2128] shrink-0">
          <div className="flex items-center gap-3">
            {iconVariants[variant]}
            <h3 id={titleId} className="text-sm font-bold text-white tracking-tight">{title}</h3>
          </div>
          <button
            onClick={onClose}
            disabled={loading}
            className="text-gray-400 hover:text-white transition-colors p-1"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Description Body */}
        <div className="p-5 overflow-y-auto flex-1">
          <div id={descriptionId} className="text-xs text-gray-300 leading-relaxed whitespace-pre-line">
            {description}
          </div>
        </div>

        {/* Actions Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 bg-[#1c2128] border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            data-dialog-initial-focus
            className="btn-secondary text-xs"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#0d1117] transition-colors disabled:opacity-50 ${btnVariants[variant]}`}
          >
            {loading ? "Processing..." : confirmText}
          </button>
        </div>
      </div>
    </dialog>
  );
}
