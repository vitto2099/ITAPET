import { PetRegistration } from '../types';

export function isPetMutirao(pet: PetRegistration | null | undefined): boolean {
  if (!pet) return false;
  if (pet.codigoHistorico) return true;
  if (typeof pet.id === 'string' && pet.id.startsWith('hist_')) return true;
  if (pet.origem === 'relatorio_consolidado_castracao') return true;
  if (typeof pet.origem === 'string' && pet.origem.includes('mutirao')) return true;
  if (pet.idOriginal) return true;
  return false;
}
