// Cloudinary utility for image upload and management

import { v2 as cloudinary } from 'cloudinary';
import { config } from '../config/env.js';

// Configure Cloudinary
if (config.CLOUDINARY_CLOUD_NAME && config.CLOUDINARY_API_KEY && config.CLOUDINARY_API_SECRET) {
  cloudinary.config({
    cloud_name: config.CLOUDINARY_CLOUD_NAME,
    api_key: config.CLOUDINARY_API_KEY,
    api_secret: config.CLOUDINARY_API_SECRET,
  });
  // eslint-disable-next-line no-console
  console.log('[cloudinary] Configured successfully with cloud:', config.CLOUDINARY_CLOUD_NAME);
} else {
  // eslint-disable-next-line no-console
  console.warn('[cloudinary] Not configured - CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, or CLOUDINARY_API_SECRET missing');
}

/**
 * Upload an image buffer to Cloudinary
 * @param {Buffer} buffer - Image buffer
 * @param {string} folder - Folder name in Cloudinary
 * @param {string} publicId - Optional public ID
 * @returns {Promise<string>} - Secure URL of uploaded image
 */
export async function uploadImage(buffer, folder = 'kisansathi/marketplace', publicId = null) {
  // Check Cloudinary configuration
  if (!config.CLOUDINARY_CLOUD_NAME) {
    console.error('[cloudinary] CLOUDINARY_CLOUD_NAME is missing');
    throw new Error('Cloudinary not configured - set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET');
  }
  
  if (!config.CLOUDINARY_API_KEY) {
    console.error('[cloudinary] CLOUDINARY_API_KEY is missing');
    throw new Error('Cloudinary not configured - CLOUDINARY_API_KEY is missing');
  }
  
  if (!config.CLOUDINARY_API_SECRET) {
    console.error('[cloudinary] CLOUDINARY_API_SECRET is missing');
    throw new Error('Cloudinary not configured - CLOUDINARY_API_SECRET is missing');
  }

  try {
    const uploadOptions = {
      folder,
      transformation: [
        { quality: 'auto', fetch_format: 'auto' },
        { width: 800, crop: 'limit' },
      ],
    };

    if (publicId) {
      uploadOptions.public_id = publicId;
    }

    console.log('[cloudinary] Starting upload to folder:', folder, 'with buffer size:', buffer.length);
    
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        uploadOptions,
        (error, result) => {
          if (error) {
            console.error('[cloudinary] Upload stream error:', error);
            reject(error);
          } else {
            console.log('[cloudinary] Upload stream successful:', result);
            resolve(result);
          }
        }
      ).end(buffer);
    });

    // eslint-disable-next-line no-console
    console.log('[cloudinary] Image uploaded successfully:', result.secure_url);
    return result.secure_url;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('[cloudinary] Upload failed with error:', error.message);
    console.error('[cloudinary] Full error details:', error);
    throw new Error(`Image upload failed: ${error.message}`);
  }
}

/**
 * Delete an image from Cloudinary
 * @param {string} publicId - Public ID of the image to delete
 * @returns {Promise<void>}
 */
export async function deleteImage(publicId) {
  if (!config.CLOUDINARY_CLOUD_NAME) {
    // eslint-disable-next-line no-console
    console.warn('[cloudinary] Not configured - skipping delete');
    return;
  }

  try {
    await cloudinary.uploader.destroy(publicId);
    // eslint-disable-next-line no-console
    console.log('[cloudinary] Image deleted:', publicId);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('[cloudinary] Delete failed:', error);
    throw new Error(`Image delete failed: ${error.message}`);
  }
}

/**
 * Extract public ID from Cloudinary URL
 * @param {string} url - Cloudinary URL
 * @returns {string} - Public ID
 */
export function extractPublicId(url) {
  if (!url) return null;
  
  // Extract public ID from Cloudinary URL
  // URL format: https://res.cloudinary.com/{cloud_name}/image/upload/v{version}/{folder}/{public_id}.{format}
  const match = url.match(/\/v\d+\/(.+?)\.\w+$/);
  return match ? match[1] : null;
}

export { cloudinary };
