import { apiRequest } from "../api";

const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export const uploadImageFile = async (file, folder = "general") => {
  if (!file) {
    throw new Error("Choose an image to upload.");
  }
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Choose a PNG, JPEG, WebP, or GIF image.");
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error("The image must be smaller than 2 MB.");
  }

  const formData = new FormData();
  formData.append("image", file);
  const response = await apiRequest.post(
    `/api/upload?folder=${encodeURIComponent(folder)}`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  const imageUrl = response.data?.url;
  if (typeof imageUrl !== "string" || !imageUrl) {
    throw new Error("The image upload response did not include a URL.");
  }
  return imageUrl;
};

export default uploadImageFile;
