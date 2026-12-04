import React from 'react';
import { Landmark, Smartphone } from 'lucide-react';
import { PetRegistration } from '../types';
import { isPetMutirao } from '../utils/petCategory';

interface PetCategoryBadgeProps {
  pet: PetRegistration | null | undefined;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const PetCategoryBadge: React.FC<PetCategoryBadgeProps> = ({
  pet,
  className = '',
  size = 'md'
}) => {
  if (!pet) return null;
  const mutirao = isPetMutirao(pet);

  const sizeClasses = {
    sm: 'text-xs px-2.5 py-1 gap-1.5',
    md: 'text-xs px-3 py-1 gap-1.5',
    lg: 'text-sm px-3.5 py-1.5 gap-2'
  }[size];

  if (mutirao) {
    return (
      <span
        title="Animal atendido no Mutirão Municipal de Castração"
        className={`inline-flex items-center rounded-full bg-amber-50 text-amber-900 border border-amber-200 font-semibold shrink-0 whitespace-nowrap ${sizeClasses} ${className}`}
      >
        <Landmark className="w-3.5 h-3.5 text-amber-700 shrink-0" />
        <span>Mutirão Municipal</span>
      </span>
    );
  }

  return (
    <span
      title="Animal cadastrado pelo tutor no portal ItaPet"
      className={`inline-flex items-center rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold shrink-0 whitespace-nowrap ${sizeClasses} ${className}`}
    >
      <Smartphone className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
      <span>Cadastro Online</span>
    </span>
  );
};
