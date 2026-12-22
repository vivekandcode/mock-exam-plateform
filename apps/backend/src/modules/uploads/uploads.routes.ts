import { Router } from 'express';
import multer from 'multer';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { uploadImageToCloudinary } from '../../utils/cloudinary.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  },
});

const uploadsRouter = Router();

uploadsRouter.use(authenticate);

uploadsRouter.post('/image', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400).json({
        status: 'error',
        message: 'Please select an image file to upload',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const folder =
      typeof req.body?.folder === 'string' && /^[a-z0-9\-_]+$/i.test(req.body.folder.trim())
        ? req.body.folder.trim()
        : 'questions';

    const result = await uploadImageToCloudinary(req.file.buffer, folder);
    res.status(201).json({
      status: 'success',
      message: 'Image uploaded successfully',
      data: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

export { uploadsRouter };

