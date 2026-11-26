const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export const uploadImageFile = (file) =>
  new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error("Choose an image to upload."));
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      reject(new Error("Choose a PNG, JPEG, WebP, or GIF image."));
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      reject(new Error("The image must be smaller than 2 MB."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("The image could not be read."));
        return;
      }
      resolve(reader.result);
    };
    reader.readAsDataURL(file);
  });

export default uploadImageFile;
