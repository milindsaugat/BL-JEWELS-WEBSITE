import { v2 as cloudinary } from 'cloudinary';
import path from 'path';

const ensureCloudinaryConfigured = () => {
  const cloud_name = process.env.CLOUDINARY_CLOUD_NAME;
  const api_key = process.env.CLOUDINARY_API_KEY;
  const api_secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud_name || !api_key || !api_secret) {
    throw new Error('Cloudinary environment credentials are not configured.');
  }
  cloudinary.config({ cloud_name, api_key, api_secret, secure: true });
};

if (
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

/**
 * Uploads a file buffer directly to Cloudinary while preserving the exact original file name.
 * @param {Buffer} buffer - File buffer from Multer
 * @param {string} originalname - Original file name with extension
 * @param {string} folder - Target Cloudinary folder (e.g., 'bl-jewels/banners', 'bl-jewels/products')
 * @returns {Promise<{ secure_url: string, public_id: string, original_filename: string, format: string, width: number, height: number }>}
 */
export const uploadBufferToCloudinary = (buffer, originalname, folder = 'bl-jewels') => {
  return new Promise((resolve, reject) => {
    try {
      ensureCloudinaryConfigured();
    } catch (cfgErr) {
      return reject(cfgErr);
    }
    // Preserve original filename without extension for public_id
    const parsed = path.parse(originalname);
    // Sanitize spaces/special characters to hyphens while keeping readable name
    const sanitizedBaseName = parsed.name
      .trim()
      .replace(/[\s_]+/g, '-')
      .replace(/[^a-zA-Z0-9-]/g, '')
      .toLowerCase() || 'asset';

    const isVideo = /\.(mp4|webm|mov|mkv|avi)$/i.test(originalname);
    const uniqueId = `${sanitizedBaseName}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    const uploadOptions = {
      folder,
      public_id: uniqueId,
      use_filename: true,
      unique_filename: false,
      resource_type: 'auto', // Cloudinary automatically detects image vs video
    };

    const uploadStream = cloudinary.uploader.upload_stream(
      uploadOptions,
      (error, result) => {
        if (error) {
          console.error('Cloudinary upload error:', error);
          return reject(error);
        }
        resolve({
          secure_url: result.secure_url,
          public_id: result.public_id,
          original_filename: originalname,
          format: result.format,
          resource_type: result.resource_type || (isVideo ? 'video' : 'image'),
          width: result.width,
          height: result.height,
          bytes: result.bytes,
        });
      }
    );

    uploadStream.end(buffer);
  });
};

/**
 * Deletes an image or video from Cloudinary by its public_id.
 * @param {string} publicId - Cloudinary public_id (e.g., 'bl-jewels/banners/festive-hero')
 * @param {string} resourceType - 'image' or 'video'
 * @returns {Promise<any>}
 */
export const deleteFromCloudinary = async (publicId, resourceType = 'image') => {
  if (!publicId) return { result: 'noop', message: 'No publicId provided' };
  try {
    ensureCloudinaryConfigured();
    const res = await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
    console.log(`✦ Cloudinary Asset Purged: [${publicId}] -> Status: ${res.result}`);
    return res;
  } catch (error) {
    console.warn(`⚠️ Cloudinary Purge Warning for [${publicId}]:`, error.message);
    return { result: 'error', error: error.message };
  }
};

/**
 * Helper to extract Cloudinary public_id from a full URL if not explicitly stored.
 * Example URL:
 * https://res.cloudinary.com/uuhuaten/image/upload/v1730367200/bl-jewels/banners/my-banner.jpg
 * returns: bl-jewels/banners/my-banner
 */
export const extractPublicIdFromUrl = (url) => {
  if (!url || typeof url !== 'string' || !url.includes('cloudinary.com')) {
    return null;
  }
  try {
    const uploadIndex = url.indexOf('/upload/');
    if (uploadIndex === -1) return null;
    let pathAfterUpload = url.substring(uploadIndex + '/upload/'.length);
    // Remove version tag if present: v1234567890/
    pathAfterUpload = pathAfterUpload.replace(/^v\d+\//, '');
    // Remove file extension
    const lastDotIndex = pathAfterUpload.lastIndexOf('.');
    if (lastDotIndex !== -1) {
      pathAfterUpload = pathAfterUpload.substring(0, lastDotIndex);
    }
    return pathAfterUpload;
  } catch {
    return null;
  }
};

export default cloudinary;

