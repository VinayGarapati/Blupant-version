import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { env } from '../config/env.js';
import { authenticate } from '../middleware/auth.js';
import { uploadSingleFile } from '../middleware/upload.js';
import { validateObjectIdParam } from '../middleware/validate.js';
import { Attachment } from '../models/index.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';

const router = express.Router();

router.post(
  '/uploads',
  authenticate,
  (req, res, next) => {
    uploadSingleFile(req, res, (err) => {
      if (err) return next(err);
      return next();
    });
  },
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new AppError('File is required', 400, 'FILE_REQUIRED');
    }
    const purpose = String(req.body?.purpose || 'SUPPORT_ATTACHMENT');
    const attachment = await Attachment.create({
      ownerUserId: req.user._id,
      authorizedUsers: [req.user._id],
      purpose,
      originalName: req.file.originalname,
      storedFilename: req.file.filename,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      isPublicAsset: purpose === 'EQUIPMENT_PHOTO',
    });
    return sendSuccess(
      res,
      {
        id: String(attachment._id),
        originalName: attachment.originalName,
        mimeType: attachment.mimeType,
        sizeBytes: attachment.sizeBytes,
        downloadUrl: `/api/v1/uploads/${attachment._id}/download`,
      },
      'File uploaded',
      201
    );
  })
);

router.get(
  '/uploads/:id/download',
  authenticate,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const attachment = await Attachment.findById(req.params.id).lean();
    if (!attachment) throw new AppError('Attachment not found', 404, 'NOT_FOUND');

    const isAllowed =
      attachment.isPublicAsset ||
      req.user.isInternalStaff ||
      String(attachment.ownerUserId) === req.user.id ||
      attachment.authorizedUsers.some((u) => String(u) === req.user.id);

    if (!isAllowed) {
      throw new AppError('Forbidden file access', 403, 'FORBIDDEN');
    }

    const filePath = path.join(env.uploadDir, attachment.storedFilename);
    if (!fs.existsSync(filePath)) {
      throw new AppError('Stored file missing on disk', 404, 'FILE_MISSING');
    }
    res.setHeader('Content-Type', attachment.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${attachment.originalName.replace(/"/g, '')}"`);
    return fs.createReadStream(filePath).pipe(res);
  })
);

export default router;

