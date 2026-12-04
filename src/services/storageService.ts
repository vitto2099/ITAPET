import { isSupabaseConfigured, requireSupabase } from './supabaseClient';
import { blobToDataUrl, compressImageFile } from '../utils/imageCompression';

async function uploadToBucket(
  bucket: 'pet-photos' | 'vaccine-proofs' | 'avatars',
  path: string,
  file: File,
  maxDimension = 1280
): Promise<string> {
  const compressed = await compressImageFile(file, maxDimension);

  if (!isSupabaseConfigured()) {
    // Prévia local sem Supabase: devolve versão comprimida em Data URL
    return blobToDataUrl(compressed.blob);
  }

  const supabase = requireSupabase();
  const fullPath = `${path}.${compressed.ext}`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(fullPath, compressed.blob, {
      contentType: compressed.contentType,
      upsert: false
    });

  if (error) {
    throw new Error(`Erro ao enviar imagem (${error.message}).`);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(fullPath);
  return data.publicUrl;
}

export async function uploadPetPhoto(
  file: File,
  userId: string,
  prefix = 'pet'
): Promise<string> {
  const unique = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  return uploadToBucket('pet-photos', `${userId}/${prefix}_${unique}`, file, 1280);
}

export async function uploadVaccineProof(
  file: File,
  vetId: string,
  petId: string
): Promise<string> {
  const unique = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  return uploadToBucket('vaccine-proofs', `${vetId}/${petId}_${unique}`, file, 1280);
}

export async function uploadAvatarPhoto(file: File, userId: string): Promise<string> {
  const unique = `${Date.now()}`;
  return uploadToBucket('avatars', `${userId}/avatar_${unique}`, file, 512);
}
