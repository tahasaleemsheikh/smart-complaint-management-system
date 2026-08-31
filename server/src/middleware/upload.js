const path = require('path');
const fs = require('fs');
const multer = require('multer');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');

// Created at startup so the very first upload cannot fail on a missing folder.
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_MIME = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    // Never reuse the client's filename — it could contain path segments.
    const ext = path.extname(file.originalname).toLowerCase().slice(0, 10);
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `complaint-${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME.includes(file.mimetype)) return cb(null, true);
    return cb(new Error('Only JPG, PNG, WEBP or GIF images can be attached'));
  },
});

/** Public URL path for a stored file, or null when nothing was uploaded. */
function publicUrl(file) {
  return file ? `/uploads/${file.filename}` : null;
}

/** Best-effort cleanup — used when a complaint fails validation after upload. */
function removeUpload(file) {
  if (!file) return;
  fs.promises.unlink(path.join(UPLOAD_DIR, file.filename)).catch(() => {});
}

module.exports = { upload, publicUrl, removeUpload, UPLOAD_DIR, MAX_BYTES };
