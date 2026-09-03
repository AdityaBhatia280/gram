import React from 'react';

interface SectionBadgeProps {
  label?: string;
  text?: string;
  className?: string;
  pulse?: boolean;
  pulseColor?: string;
}

export const SectionBadge: React.FC<SectionBadgeProps> = ({
  label,
  text,
  className = '',
  pulse = false,
}) => {
  const content = label || text || '';
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-md border border-[#E3E4DF] dark:border-[#29312E] bg-[#E7F0EA] dark:bg-[#1A2E26] px-2.5 py-0.5 text-xs font-medium text-[#174A3A] dark:text-[#A8C7B8] ${className}`}
    >
      {pulse && (
        <span className="h-1.5 w-1.5 rounded-full bg-[#174A3A] dark:bg-[#A8C7B8]" />
      )}
      <span className="font-mono text-[11px] tracking-wide uppercase">
        {content}
      </span>
    </div>
  );
};

interface GradientBorderCardProps {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
}

export const GradientBorderCard: React.FC<GradientBorderCardProps> = ({
  children,
  className = '',
  innerClassName = '',
}) => {
  return (
    <div
      className={`rounded-xl border border-[#E3E4DF] dark:border-[#29312E] bg-white dark:bg-[#181D1B] p-4 ${className}`}
    >
      <div className={`h-full w-full ${innerClassName}`}>
        {children}
      </div>
    </div>
  );
};

export const GradientText: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => {
  return (
    <span className={`text-[#174A3A] dark:text-[#A8C7B8] font-semibold ${className}`}>
      {children}
    </span>
  );
};
