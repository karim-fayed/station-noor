/**
 * ضغط الصور في المتصفح قبل الرفع لتقليل استهلاك Supabase Storage بنسبة >95%
 * (تحويل إلى WebP أو JPEG بحد أقصى 800px وجودة 0.65 -> ~40-70 KB فقط)
 */
export async function compressMonitoringPhoto(
  file: File,
  maxDimension = 800,
  quality = 0.65
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        if (width >= height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas context unavailable"));
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else {
            canvas.toBlob(
              (fallback) => {
                if (fallback) resolve(fallback);
                else reject(new Error("Image compression failed"));
              },
              "image/jpeg",
              quality
            );
          }
        },
        "image/webp",
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Invalid image file"));
    };

    img.src = url;
  });
}
