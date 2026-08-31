const path = require('path');
const fs = require('fs');
const multer = require('multer');
const ApiError = require('../utils/ApiError');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_MIME = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    // Sanitize extension: lowercased, only alpha-numeric
    const rawExt = path.extname(file.originalname).toLowerCase();
    const ext = ALLOWED_EXT.includes(rawExt) ? rawExt : '.jpg';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `complaint-${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    const rawExt = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXT.includes(rawExt) || !ALLOWED_MIME.includes(file.mimetype)) {
      return cb(new ApiError(400, 'Invalid file type. Only JPEG, PNG, WebP or GIF images are permitted.'));
    }
    cb(null, true);
  },
});

/**
 * Validates the file buffer header (magic bytes) to prevent disguised executables.
 */
function isValidMagicBytes(buffer) {
  if (!buffer || buffer.length < 4) return false;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return true;

  // PNG: 89 50 4E 47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return true;

  // GIF: 47 49 46 38 ('GIF8')
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) return true;

  // WebP: RIFF ... WEBP (52 49 46 46)
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return true;
  }

  return false;
}

/**
 * Post-upload middleware that verifies the file on disk matches authentic image magic numbers.
 */
async function verifyUploadedImage(req, res, next) {
  if (!req.file) return next();

  const filePath = path.join(UPLOAD_DIR, req.file.filename);
  try {
    const buffer = Buffer.alloc(16);
    const fd = await fs.promises.open(filePath, 'r');
    await fd.read(buffer, 0, 16, 0);
    await fd.close();

    if (!isValidMagicBytes(buffer)) {
      // Remove malicious/corrupt file immediately
      await fs.promises.unlink(filePath).catch(() => {});
      return next(
        ApiError.badRequest(
          'Security violation: File header magic bytes do not match a valid image format.'
        )
      );
    }
    next();
  } catch (err) {
    await fs.promises.unlink(filePath).catch(() => {});
    next(ApiError.badRequest('Failed to process image attachment.'));
  }
}

/** Public URL path for a stored file, or null when nothing was uploaded. */
function publicUrl(file) {
  return file ? `/uploads/${file.filename}` : null;
}

/** Best-effort cleanup — used when a complaint fails validation after upload. */
function removeUpload(file) {
  if (!file) return;
  fs.promises.unlink(path.join(UPLOAD_DIR, file.filename)).catch(() => {});
}

module.exports = {
  upload,
  verifyUploadedImage,
  isValidMagicBytes,
  publicUrl,
  removeUpload,
  UPLOAD_DIR,
  MAX_BYTES,
};
