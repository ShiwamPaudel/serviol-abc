/**
 * Shrinks a camera photo in the browser before upload: longest side 1800 px, JPEG at 0.8 quality.
 * A typical 4-6 MB phone photo becomes 300-600 KB and stays readable. PDFs and images the browser
 * cannot decode are returned unchanged (the server then checks their type and size).
 */
const MAX_SIDE = 1800;

export async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return file;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
  if (!blob) return file;
  // Keep the original if it was already smaller (for example a small PNG screenshot).
  if (blob.size >= file.size && (file.type === "image/jpeg" || file.type === "image/png" || file.type === "image/webp")) return file;
  const name = file.name.replace(/\.[^.]+$/, "") || "report";
  return new File([blob], `${name}.jpg`, { type: "image/jpeg" });
}
