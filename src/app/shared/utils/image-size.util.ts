/**
 * Devuelve la imagen en las medidas exactas indicadas. El recortador redondea según el tamaño de la foto
 * original y puede quedarse 1 o más píxeles corto (511×511), y la API solo acepta la medida exacta.
 */
export async function resizeToExact(image: Blob, width: number, height: number): Promise<Blob> {
  const bitmap = await createImageBitmap(image);
  try {
    if (bitmap.width === width && bitmap.height === height) return image;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas no disponible');
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('No se pudo generar la imagen')), 'image/jpeg', 0.9));
  } finally {
    bitmap.close();
  }
}
