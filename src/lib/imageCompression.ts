import { STORAGE_BUCKET, supabase } from './supabase';

export interface CompressedImageResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

/**
 * Compresses an image file in the browser using HTML5 Canvas:
 * - Max width: 1080px (maintains aspect ratio)
 * - Format: image/jpeg
 * - Quality: 0.7 (~150KB typical output)
 */
export async function compressImageClientSide(
  inputFile: File,
  maxWidth = 1080,
  quality = 0.7
): Promise<CompressedImageResult> {
  const imageBitmap = await loadImageFromFile(inputFile);
  const scale = imageBitmap.width > maxWidth ? maxWidth / imageBitmap.width : 1;
  const targetWidth = Math.max(1, Math.round(imageBitmap.width * scale));
  const targetHeight = Math.max(1, Math.round(imageBitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Não foi possível inicializar o canvas para compressão.');
  }

  // Fill dark/white neutral background in case PNG has transparency before JPEG encoding
  ctx.fillStyle = '#080C0A';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(imageBitmap, 0, 0, targetWidth, targetHeight);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Falha ao gerar imagem JPEG comprimida.'));
      },
      'image/jpeg',
      quality
    );
  });

  const cleanBaseName = inputFile.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const compressedFile = new File([blob], `${cleanBaseName}_${Date.now()}.jpg`, {
    type: 'image/jpeg',
  });

  return {
    file: compressedFile,
    originalBytes: inputFile.size,
    compressedBytes: compressedFile.size,
    width: targetWidth,
    height: targetHeight,
  };
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Arquivo de imagem inválido ou corrompido.'));
    };
    img.src = objectUrl;
  });
}

export async function uploadCompressedMedia(
  file: File,
  folder: 'posts' | 'escudos' | 'avatares'
): Promise<{ publicUrl: string; compressedBytes: number; originalBytes: number }> {
  const compressed = await compressImageClientSide(file, 1080, 0.7);
  const path = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;

  const { error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(path, compressed.file, {
      contentType: 'image/jpeg',
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`Erro no upload para ${STORAGE_BUCKET}: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return {
    publicUrl: data.publicUrl,
    compressedBytes: compressed.compressedBytes,
    originalBytes: compressed.originalBytes,
  };
}
