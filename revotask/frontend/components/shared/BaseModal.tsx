"use client";

import { useEffect, useId, type ReactNode } from "react";
import { BaseButton } from "./BaseButton";
import { X } from "lucide-react";

export interface BaseModalProps {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

export function BaseModal({ isOpen, title, onClose, children, footer }: BaseModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-lg font-semibold tracking-tight text-slate-900">
            {title}
          </h2>
          <BaseButton variant="ghost" aria-label="Close" onClick={onClose}>
            <X className="h-4 w-4" strokeWidth={1.75} />
          </BaseButton>
        </div>
        <div>{children}</div>
        {footer && <div className="mt-6 flex flex-col-reverse justify-end gap-2 sm:flex-row">{footer}</div>}
      </div>
    </div>
  );
}
