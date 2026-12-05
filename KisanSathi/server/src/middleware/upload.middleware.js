import multer from "multer";
import { ApiError } from "../utils/ApiError.js";

// Use memory storage for Cloudinary uploads (no local file storage needed)
const storage = multer.memoryStorage();

export const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 5,
  },
  fileFilter: (req, file, cb) => {
    // eslint-disable-next-line no-console
    console.log('[upload] Received file:', file.originalname, file.mimetype, file.size);
    // Allow all image types
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new ApiError(400, 'Only image files are allowed', 'invalid_file_type'), false);
    }
  }
});