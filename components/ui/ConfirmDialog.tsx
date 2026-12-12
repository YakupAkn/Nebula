"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  /** Onaylamak için yazılması gereken metin (ör. e-posta). Boşsa istenmez. */
  confirmText?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

/**
 * window.confirm yerine erişilebilir onay penceresi.
 * confirmText verilirse kullanıcı metni birebir yazmadan onaylayamaz.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmText,
  confirmLabel = "Onayla",
  cancelLabel = "Vazgeç",
  tone = "danger",
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState("");
  const confirmed = !confirmText || typed === confirmText;

  const close = () => {
    if (busy) return;
    setTyped("");
    onCancel();
  };

  const danger = tone === "danger";

  return (
    <Modal
      open={open}
      onClose={close}
      title={title}
      description={description}
      widthClass="max-w-md"
      dismissible={!busy}
    >
      <div className="px-6 py-5 space-y-4">
        {confirmText && (
          <div>
            <p className="mb-2 text-sm text-ink-muted">
              Onaylamak için <span className="font-semibold text-ink">{confirmText}</span> yazın:
            </p>
            <label htmlFor="confirm-dialog-input" className="sr-only">
              Onay metni
            </label>
            <input
              id="confirm-dialog-input"
              type="text"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              disabled={busy}
              className="w-full rounded-xl border border-line bg-surface-2 px-4 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
            />
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={close}
            disabled={busy}
            className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-ink-muted transition hover:bg-surface-3 hover:text-ink disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => void onConfirm()}
            disabled={!confirmed || busy}
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
              danger ? "bg-rose-600 text-white hover:bg-rose-700" : "bg-strong text-on-strong hover:bg-strong-hover"
            }`}
          >
            {busy ? "İşleniyor..." : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
