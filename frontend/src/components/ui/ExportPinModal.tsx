"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { KeyRound, Loader2, Lock, ShieldCheck, X } from "lucide-react";
import { verifyExportPin } from "@/lib/api";

const STORAGE_KEY = "tl_export_unlocked_until";
const UNLOCK_DURATION_MS = 15 * 60 * 1000; // 15 دقيقة

function isSessionUnlocked(): boolean {
  if (typeof window === "undefined") return false;
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return false;
  const expiresAt = Number(raw);
  if (Number.isNaN(expiresAt) || Date.now() > expiresAt) {
    sessionStorage.removeItem(STORAGE_KEY);
    return false;
  }
  return true;
}

export function useExportPinGuard() {
  const [isOpen, setIsOpen] = useState(false);
  const pendingActionRef = useRef<(() => void | Promise<void>) | null>(null);

  const runProtectedExport = useCallback(
    (exportFn: () => void | Promise<void>) => {
      if (isSessionUnlocked()) {
        void exportFn();
        return;
      }
      pendingActionRef.current = exportFn;
      setIsOpen(true);
    },
    []
  );

  const handleVerified = useCallback(() => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem(
        STORAGE_KEY,
        String(Date.now() + UNLOCK_DURATION_MS)
      );
    }
    setIsOpen(false);
    const fn = pendingActionRef.current;
    pendingActionRef.current = null;
    if (fn) {
      void fn();
    }
  }, []);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    pendingActionRef.current = null;
  }, []);

  return {
    isPinModalOpen: isOpen,
    runProtectedExport,
    handlePinVerified: handleVerified,
    closePinModal: handleClose,
  };
}

interface ExportPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerified: () => void;
}

export default function ExportPinModal({
  isOpen,
  onClose,
  onVerified,
}: ExportPinModalProps) {
  const [pin, setPin] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setPin("");
      setErrorMsg(null);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim() || isChecking) return;

    setIsChecking(true);
    setErrorMsg(null);
    try {
      await verifyExportPin(pin.trim());
      onVerified();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "الرمز السري غير صحيح"
      );
      setPin("");
      inputRef.current?.focus();
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-60 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm rounded-2xl bg-[#0F172A] border border-blue-400/30 p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/30 text-blue-300 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">
                صلاحية استخراج التقارير
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                أدخل الرمز السري للتيم ليدر للمتابعة
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <KeyRound className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={inputRef}
              type="password"
              inputMode="numeric"
              autoComplete="off"
              placeholder="••••••"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="w-full bg-[#0B1437] border border-white/15 focus:border-blue-500 rounded-xl pr-10 pl-4 py-2.5 text-center text-lg font-extrabold tracking-[0.35em] text-white outline-none"
            />
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs font-semibold text-rose-300 text-center">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="submit"
              disabled={!pin.trim() || isChecking}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer transition-colors"
            >
              {isChecking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              <span>{isChecking ? "جاري التحقق..." : "تأكيد واستخراج"}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}