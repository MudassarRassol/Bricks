const multer = require('multer');
const path = require('path');

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const VIDEO_EXTS = new Set(['.mp4']);
const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VIDEO_MIMES = new Set(['video/mp4']);

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;   // 10 MB
const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB

const storage = multer.memoryStorage();

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (IMAGE_EXTS.has(ext) && IMAGE_MIMES.has(mime)) {
    return cb(null, true);
  }
  if (VIDEO_EXTS.has(ext) && VIDEO_MIMES.has(mime)) {
    return cb(null, true);
  }

  const err = new Error('Only jpg, jpeg, png, webp images and mp4 videos are allowed.');
  err.status = 400;
  return cb(err, false);
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_VIDEO_BYTES,
    files: 20,
  },
});

function validateUploadedFileSizes(req, res, next) {
  const files = req.files || (req.file ? [req.file] : []);
  for (const file of files) {
    const isVideo = file.mimetype === 'video/mp4';
    if (!isVideo && file.size > MAX_IMAGE_BYTES) {
      return res.status(400).json({ error: `Image "${file.originalname}" exceeds the 10 MB limit.` });
    }
    if (isVideo && file.size > MAX_VIDEO_BYTES) {
      return res.status(400).json({ error: `Video "${file.originalname}" exceeds the 100 MB limit.` });
    }
  }
  return next();
}

module.exports = {
  upload,
  validateUploadedFileSizes,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
};
