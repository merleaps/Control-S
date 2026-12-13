import React from 'react';
import { LogoSize } from '../types/adminConfig';

interface ControlSLogoProps {
  compact?: boolean;
  showSubtitle?: boolean;
  subtitle?: string;
  logoSize?: LogoSize;
  className?: string;
}

const SIZE_CLASS: Record<LogoSize, string> = {
  compact: 'h-14',
  default: 'h-[72px]',
  large: 'h-[88px]',
};

export const ControlSLogo: React.FC<ControlSLogoProps> = ({
  compact = false,
  showSubtitle = false,
  subtitle = 'Controle de Gastos',
  logoSize = 'default',
  className = '',
}) => {
  if (compact) {
    return (
      <div className={`inline-flex items-center select-none shrink-0 ${className}`}>
        <img
          src="/assets/aistudio/control-s-logo-transparent.png"
          alt="Control-S"
          className="h-11 w-auto object-contain controls-logo-light"
        />
        <img
          src="/assets/aistudio/control-s-logo-dark-gold.png"
          alt="Control-S"
          className="h-11 w-auto object-contain controls-logo-dark"
        />
      </div>
    );
  }

  const sizeClass = SIZE_CLASS[logoSize] ?? SIZE_CLASS.default;

  return (
    <div className={`flex flex-col items-center justify-center select-none ${className}`}>
      <img
        src="/assets/aistudio/control-s-logo-transparent.png"
        alt="Control-S"
        className={`${sizeClass} w-auto object-contain controls-logo-light transition-all`}
      />
      <img
        src="/assets/aistudio/control-s-logo-dark-gold.png"
        alt="Control-S"
        className={`${sizeClass} w-auto object-contain controls-logo-dark transition-all`}
      />
      {showSubtitle && subtitle.trim() && (
        <p className="text-[11px] font-medium text-[#526273] mt-1 tracking-wide text-center">
          {subtitle}
        </p>
      )}
    </div>
  );
};

