"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface ProfileDropdownProps {
  fullName: string | null;
  email: string | null;
  onLogout: () => void;
}

function getInitial(name: string | null, email: string | null) {
  if (name && name.trim()) return name.trim().charAt(0).toUpperCase();
  if (email) return email.charAt(0).toUpperCase();
  return "?";
}

export function ProfileDropdown({ fullName, email, onLogout }: ProfileDropdownProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen]);

  const displayName = fullName || email?.split("@")[0] || "Kullanıcı";

  const go = (path: string) => {
    setIsOpen(false);
    router.push(path);
  };

  const handleSignOutClick = async () => {
    setIsOpen(false);
    await supabase.auth.signOut();
    onLogout();
    router.push("/");
  };

  const itemClass =
    "w-full text-left px-3.5 py-2 text-sm text-ink-muted hover:bg-surface-3 hover:text-ink transition-colors focus-visible:bg-surface-3";

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label="Hesap menüsü"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls="profile-menu"
        className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-surface-3 transition-all"
      >
        <span aria-hidden="true" className="w-8 h-8 rounded-full bg-strong text-on-strong flex items-center justify-center text-xs font-bold shrink-0">
          {getInitial(fullName, email)}
        </span>
        <span className="hidden md:block text-sm font-semibold text-ink max-w-[120px] truncate">
          {displayName}
        </span>
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5 text-ink-subtle hidden md:block" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
        </svg>
      </button>

      {isOpen && (
        <div
          id="profile-menu"
          ref={menuRef}
          role="menu"
          aria-label="Hesap menüsü"
          className="absolute right-0 mt-2 w-60 bg-surface border border-line rounded-xl shadow-lg z-50 py-1.5 overflow-hidden"
        >
          <div className="px-3.5 py-2.5">
            <p className="text-sm font-semibold text-ink truncate">{displayName}</p>
            <p className="text-xs text-ink-subtle truncate mt-0.5">{email}</p>
          </div>

          <div className="h-px bg-line" />

          <button type="button" role="menuitem" onClick={() => go("/profile")} className={itemClass}>
            Profil
          </button>
          <button type="button" role="menuitem" onClick={() => go("/settings")} className={itemClass}>
            Ayarlar
          </button>

          <div className="h-px bg-line my-1" />

          <button type="button" role="menuitem" onClick={() => go("/pricing")} className={`${itemClass} font-medium`}>
            Planını yükselt
          </button>

          <button type="button" role="menuitem" onClick={() => go("/nebula")} className={itemClass}>
            About Nebula
          </button>

          <div className="h-px bg-line my-1" />

          <button
            type="button"
            role="menuitem"
            onClick={handleSignOutClick}
            className="w-full text-left px-3.5 py-2 text-sm text-danger hover:bg-danger-soft transition-colors font-medium"
          >
            Çıkış Yap
          </button>
        </div>
      )}
    </div>
  );
}
