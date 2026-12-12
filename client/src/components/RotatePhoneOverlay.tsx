import React from 'react';
import { LogOut, Smartphone } from 'lucide-react';

interface RotatePhoneOverlayProps {
  onExit?: () => void;
}

export const RotatePhoneOverlay: React.FC<RotatePhoneOverlayProps> = ({
  onExit,
}) => {
  return (
    <div
      className="mobile-portrait-overlay fixed inset-0 z-50 bg-[#0D161A]/92 backdrop-blur-md flex-col items-center justify-center px-6 text-center select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Girá tu celular a horizontal"
    >
      <div className="w-20 h-20 rounded-3xl bg-[#1A2B32] border-2 border-[#1CB0F6]/60 shadow-[0_0_28px_rgba(28,176,246,0.35)] flex items-center justify-center mb-5">
        <Smartphone className="w-10 h-10 text-[#1CB0F6] animate-tilt-phone" />
      </div>

      <h2 className="text-2xl font-black text-white tracking-tight">
        Girá tu celular a horizontal
      </h2>
      <p className="text-sm font-bold text-slate-300 mt-2 max-w-xs">
        Para tocar el piano con comodidad y ver bien las notas que caen, rotá la
        pantalla.
      </p>

      {onExit && (
        <button
          type="button"
          onClick={onExit}
          className="mt-7 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#233741] hover:bg-[#2C4552] text-slate-200 text-xs font-extrabold border-b-2 border-[#0F191E]"
        >
          <LogOut className="w-4 h-4" />
          Volver al menú
        </button>
      )}
    </div>
  );
};
