import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';

interface ActionInputModalProps {
  isOpen: boolean;
  title: string;
  description?: string;
  inputLabel: string;
  placeholder?: string;
  initialValue?: string;
  confirmLabel?: string;
  confirmTone?: 'primary' | 'danger';
  inputType?: 'text' | 'textarea' | 'datetime-local';
  required?: boolean;
  onCancel: () => void;
  onConfirm: (value: string) => void | Promise<void>;
}

/**
 * Modal acessível para substituir window.prompt() e window.confirm() em dispositivos móveis e PWA.
 */
export const ActionInputModal: React.FC<ActionInputModalProps> = ({
  isOpen,
  title,
  description,
  inputLabel,
  placeholder = '',
  initialValue = '',
  confirmLabel = 'Confirmar',
  confirmTone = 'primary',
  inputType = 'text',
  required = true,
  onCancel,
  onConfirm
}) => {
  const [value, setValue] = useState(initialValue);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setValue(initialValue);
      setSubmitting(false);
    }
  }, [isOpen, initialValue]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (required && !trimmed) return;
    setSubmitting(true);
    try {
      await onConfirm(trimmed);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-white text-stone-900 rounded-3xl shadow-2xl border-2 border-stone-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 bg-stone-50 border-b border-stone-200">
          <h3 className="font-black text-base text-stone-900">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Fechar"
            className="min-h-[44px] min-w-[44px] rounded-xl text-stone-500 hover:text-stone-900 hover:bg-stone-200/70 flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {description && (
            <p className="text-xs sm:text-sm text-stone-600 font-medium leading-relaxed">
              {description}
            </p>
          )}

          <div>
            <label className="block text-xs font-black text-stone-700 uppercase tracking-wide mb-1.5">
              {inputLabel}
            </label>
            {inputType === 'textarea' ? (
              <textarea
                rows={3}
                required={required}
                placeholder={placeholder}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-[#FAF8F5] border-2 border-stone-300 text-base font-medium text-stone-900 focus:border-[#0D6838] focus:bg-white outline-none transition-all"
              />
            ) : (
              <input
                type={inputType}
                required={required}
                placeholder={placeholder}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full min-h-[46px] px-4 py-3 rounded-2xl bg-[#FAF8F5] border-2 border-stone-300 text-base font-bold text-stone-900 focus:border-[#0D6838] focus:bg-white outline-none transition-all"
              />
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-bold text-stone-600 hover:bg-stone-100 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || (required && !value.trim())}
              className={`min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-black text-white shadow-sm transition-all disabled:opacity-50 ${
                confirmTone === 'danger'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-[#0D6838] hover:bg-[#084725]'
              }`}
            >
              {submitting ? 'Salvando...' : confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
