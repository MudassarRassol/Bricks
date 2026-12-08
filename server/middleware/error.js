const multer = require('multer');

function notFoundHandler(req, res, next) {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found.' });
  }
  return next();
}

function errorHandler(err, req, res, _next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File is too large. Images max 10 MB, videos max 100 MB.' });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ error: 'Too many files selected in a single upload.' });
    }
    return res.status(400).json({ error: 'File upload error.' });
  }

  const status = Number(err.status) || Number(err.statusCode) || 500;
  const safeMessage = status < 500 && err.message
    ? err.message
    : 'An unexpected server error occurred.';

  if (status >= 500) {
    console.error('[Server Error]', err.message);
  }

  return res.status(status).json({ error: safeMessage });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
