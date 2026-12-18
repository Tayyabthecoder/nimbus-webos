import multer from 'multer';
import path from 'path';

const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB || 50);

const ALLOWED_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.svg',
  '.mp3',
  '.wav',
  '.ogg',
  '.mp4',
  '.webm',
  '.pdf',
  '.txt',
  '.md',
]);

const storage = multer.memoryStorage();

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    const err = new Error(`Unsupported file extension "${ext || 'unknown'}"`);
    err.statusCode = 400;
    return cb(err);
  }
  cb(null, true);
}

export const uploadSingleMedia = multer({
  storage,
  limits: {
    fileSize: MAX_UPLOAD_MB * 1024 * 1024,
  },
  fileFilter,
}).single('file');
