import multer from 'multer';

// Use in-memory buffer storage so files are streamed directly to Cloudinary without writing temporary local disk files
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif',
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'video/x-matroska',
    'video/avi',
    'application/pdf',
  ];

  const isSvg = file.mimetype === 'image/svg+xml' || /\.svg$/i.test(file.originalname || '');
  if (!isSvg && (allowedMimeTypes.includes(file.mimetype) || file.mimetype.startsWith('video/'))) {
    cb(null, true);
  } else {
    cb(new Error(`Unsupported file type: ${file.mimetype}. Only raster images (JPEG, PNG, WEBP, GIF, AVIF), videos, and PDF documents are allowed.`), false);
  }
};

export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max limit (supports clear phone unboxing videos)
  },
});

