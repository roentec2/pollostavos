export interface CompressedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  sizeKB: number;
}

const MAX_DATA_URL_CHARS = 240_000;

function canvasToDataUrl(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): string {
  return canvas.toDataURL(mimeType, quality);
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
      reject(new Error('No se pudo leer la imagen seleccionada.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Compresses and resizes a user-selected image file so it loads quickly
 * for customers and stays well under Firestore / API size limits.
 */
export async function compressImageFile(
  file: File
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecciona un archivo de imagen válido (JPG, PNG o WebP).');
  }

  if (file.size > 18 * 1024 * 1024) {
    throw new Error('La imagen es demasiado pesada (máximo 18 MB).');
  }

  const img = await loadImageFromFile(file);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  if (!srcWidth || !srcHeight) {
    throw new Error('Dimensiones de imagen inválidas.');
  }

  const maxDims = [960, 760, 600];
  const qualities = [0.82, 0.72, 0.62, 0.5];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('El navegador no pudo procesar la imagen.');
  }

  let bestDataUrl = '';
  let finalWidth = srcWidth;
  let finalHeight = srcHeight;

  for (const maxEdge of maxDims) {
    const scale = Math.min(1, maxEdge / Math.max(srcWidth, srcHeight));
    const width = Math.max(1, Math.round(srcWidth * scale));
    const height = Math.max(1, Math.round(srcHeight * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    finalWidth = width;
    finalHeight = height;

    for (const mimeType of ['image/webp', 'image/jpeg']) {
      for (const quality of qualities) {
        const candidate = canvasToDataUrl(canvas, mimeType, quality);
        if (!candidate.startsWith(`data:${mimeType};base64,`)) {
          continue;
        }
        bestDataUrl = candidate;
        if (candidate.length <= MAX_DATA_URL_CHARS) {
          return {
            dataUrl: candidate,
            width,
            height,
            sizeKB: Math.max(1, Math.round((candidate.length * 0.75) / 1024)),
          };
        }
      }
    }
  }

  if (!bestDataUrl || bestDataUrl.length > 290_000) {
    throw new Error(
      'No se pudo comprimir la foto lo suficiente. Intenta con otra imagen.'
    );
  }

  return {
    dataUrl: bestDataUrl,
    width: finalWidth,
    height: finalHeight,
    sizeKB: Math.max(1, Math.round((bestDataUrl.length * 0.75) / 1024)),
  };
}
