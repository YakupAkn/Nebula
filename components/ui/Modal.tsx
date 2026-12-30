"use client";

import { useCallback, useEffect, useId, useRef, type ReactNode } from "react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  /** Ekran okuyucular ve görsel başlık için. */
  title: string;
  /** Başlığı gizli tut (görsel başlık kendi içinde varsa). */
  hideTitle?: boolean;
  description?: string;
  children: ReactNode;
  /** İçerik genişliği (Tailwind sınıfı). */
  widthClass?: string;
  footer?: ReactNode;
  /** Esc / arka plan tıklaması ile kapanabilsin mi. */
  dismissible?: boolean;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Erişilebilir modal:
 * - role="dialog" + aria-modal + başlık bağı
 * - açılışta ilk odaklanabilir öğeye odak, kapanışta odağı geri verir
 * - Tab / Shift+Tab döngüsü, Esc ile kapatma
 * - gövde kaydırma kilidi
 */
export function Modal({
  open,
  onClose,
  title,
  hideTitle = false,
  description,
  children,
  widthClass = "max-w-lg",
  footer,
  dismissible = true,
}: ModalProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef(onClose);
  const dismissibleRef = useRef(dismissible);

  useEffect(() => {
    closeRef.current = onClose;
    dismissibleRef.current = dismissible;
  });

  const handleClose = useCallback(() => {
    if (dismissibleRef.current) closeRef.current();
  }, []);

  useEffect(() => {
    if (!open) return;

    restoreRef.current = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>(FOCUSABLE) ?? panel;
    // Görünür olmadan önce odaklamak bazı tarayıcılarda çalışmaz; bir kare bekle.
    const timer = window.setTimeout(() => first?.focus(), 30);

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        handleClose();
        return;
      }
      if (event.key !== "Tab") return;

      const nodes = panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (!nodes || nodes.length === 0) return;
      const list = Array.from(nodes).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (list.length === 0) return;
      const firstEl = list[0];
      const lastEl = list[list.length - 1];

      if (event.shiftKey && document.activeElement === firstEl) {
        event.preventDefault();
        lastEl.focus();
      } else if (!event.shiftKey && document.activeElement === lastEl) {
        event.preventDefault();
        firstEl.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = originalOverflow;
      restoreRef.current?.focus?.();
    };
  }, [open, handleClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={`w-full ${widthClass} max-h-[90vh] overflow-y-auto rounded-2xl border border-line bg-surface shadow-xl`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-6 pt-5 pb-4">
          <div className="min-w-0">
            <h2 id={titleId} className={`text-lg font-bold text-ink ${hideTitle ? "sr-only" : ""}`}>
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-1 text-xs text-ink-subtle">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-1 shrink-0 rounded-lg p-2 text-ink-subtle transition hover:bg-surface-3 hover:text-ink"
            aria-label="Kapat"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.2} stroke="currentColor" className="h-5 w-5" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {children}

        {footer && <div className="border-t border-line px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}
