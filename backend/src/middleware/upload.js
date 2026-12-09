import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';
import { generateToken } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

fs.mkdirSync(env.uploadDir, { recursive: true });

const ALLOWED_MIME_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, env.uploadDir),
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_EXT[file.mimetype];
    if (!ext) {
      return cb(new AppError('Unsupported file type', 400, 'INVALID_FILE_TYPE'));
    }
    return cb(null, `${Date.now()}_${generateToken(12)}${ext}`);
  },
});

export const uploadSingleFile = multer({
  storage,
  limits: {
    fileSize: env.uploadMaxSizeMb * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_MIME_EXT[file.mimetype] || ['.exe', '.sh', '.bat', '.js', '.mjs', '.php'].includes(ext)) {
      return cb(new AppError('Executable or unsupported files are not allowed', 400, 'INVALID_FILE_TYPE'));
    }
    return cb(null, true);
  },
}).single('file');

