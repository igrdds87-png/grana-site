import React from 'react';
import {
  Car,
  Cpu,
  Heart,
  Tv,
  Sparkles,
  Utensils,
  Home,
  HeartPulse,
  Tag,
} from 'lucide-react';

const ICON_MAP = {
  Carro: Car,
  Tecnologia: Cpu,
  Namorada: Heart,
  Entretenimento: Tv,
  Higiene: Sparkles,
  Alimentação: Utensils,
  Moradia: Home,
  Saúde: HeartPulse,
  Outros: Tag,
};

/**
 * Bare minimalist icon (no surrounding gray square box), aligned cleanly beside item text.
 */
export function CategoryIcon({ categoria, size = 18, className = '' }) {
  const Icon = ICON_MAP[categoria] || Tag;
  return (
    <Icon
      size={size}
      strokeWidth={1.6}
      className={`shrink-0 text-zinc-400 dark:text-zinc-500 ${className}`}
      aria-hidden="true"
    />
  );
}
