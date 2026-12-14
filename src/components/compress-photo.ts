/**
 * Shrinks a photo in the browser to a JPEG of about 300 KB (ADR 0011).
 * Drawing to a canvas and re-encoding drops EXIF, including GPS.
 */
export async function compressPhoto(file: File, targetBytes = 300 * 1024): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    let longSide = 1600;
    for (let attempt = 0; attempt < 5; attempt++) {
      const scale = Math.min(1, longSide / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is not available.");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.82, 0.7, 0.6]) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", quality),
        );
        if (blob && blob.size <= targetBytes) return blob;
      }
      longSide = Math.round(longSide * 0.75);
    }
  } finally {
    bitmap.close();
  }
  throw new Error("Could not make the photo small enough.");
}
