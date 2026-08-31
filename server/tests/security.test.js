const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
  verifyAccessToken,
  verifyRefreshToken,
} = require('../src/utils/token');
const { hasPermission } = require('../src/middleware/permissions');
const { isValidMagicBytes } = require('../src/middleware/upload');
const {
  registerSchema,
  loginSchema,
  createComplaintSchema,
  bulkStatusSchema,
} = require('../src/middleware/validate');
const { ROLES } = require('../src/utils/constants');

describe('Production-Level Security Suite', () => {
  describe('JWT Access & Refresh Token Rotation', () => {
    const mockUser = { _id: '6a9549cce2f4e394240f3db9', role: 'admin' };

    test('Generates and verifies short-lived access token', () => {
      const token = generateAccessToken(mockUser);
      assert.ok(token);
      const decoded = verifyAccessToken(token);
      assert.equal(decoded.id, mockUser._id);
      assert.equal(decoded.role, 'admin');
      assert.equal(decoded.type, 'access');
    });

    test('Generates cryptographically distinct refresh tokens and computes SHA-256 hash', () => {
      const ref1 = generateRefreshToken(mockUser);
      const ref2 = generateRefreshToken(mockUser);
      assert.notEqual(ref1, ref2);

      const hash1 = hashToken(ref1);
      const hash2 = hashToken(ref2);
      assert.notEqual(hash1, hash2);
      assert.equal(hash1.length, 64); // SHA-256 hex length
    });
  });

  describe('Permission-Based Access Control (PBAC)', () => {
    test('Admin possesses global administrative and security permissions', () => {
      assert.equal(hasPermission(ROLES.ADMIN, 'complaints:bulk'), true);
      assert.equal(hasPermission(ROLES.ADMIN, 'users:unlock'), true);
      assert.equal(hasPermission(ROLES.ADMIN, 'security:view'), true);
      assert.equal(hasPermission(ROLES.ADMIN, 'categories:manage'), true);
    });

    test('Staff has operational permissions but cannot delete complaints or manage users', () => {
      assert.equal(hasPermission(ROLES.STAFF, 'complaints:update_status'), true);
      assert.equal(hasPermission(ROLES.STAFF, 'analytics:view'), true);
      assert.equal(hasPermission(ROLES.STAFF, 'complaints:delete'), false);
      assert.equal(hasPermission(ROLES.STAFF, 'users:manage'), false);
      assert.equal(hasPermission(ROLES.STAFF, 'security:manage'), false);
    });

    test('Student/Resident can only create and update their complaint status', () => {
      assert.equal(hasPermission(ROLES.USER, 'complaints:create'), true);
      assert.equal(hasPermission(ROLES.USER, 'complaints:bulk'), false);
      assert.equal(hasPermission(ROLES.USER, 'users:unlock'), false);
    });
  });

  describe('Magic-Byte Image Attachment Verification', () => {
    test('Accepts valid PNG binary header (89 50 4E 47)', () => {
      const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      assert.equal(isValidMagicBytes(pngHeader), true);
    });

    test('Accepts valid JPEG binary header (FF D8 FF)', () => {
      const jpegHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
      assert.equal(isValidMagicBytes(jpegHeader), true);
    });

    test('Accepts valid WebP binary header (RIFF ... WEBP)', () => {
      const webpHeader = Buffer.from([
        0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
      ]);
      assert.equal(isValidMagicBytes(webpHeader), true);
    });

    test('Rejects malicious executable binaries disguised as images (MZ header 4D 5A)', () => {
      const exeHeader = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
      assert.equal(isValidMagicBytes(exeHeader), false);
    });

    test('Rejects script or plain text files disguised as images', () => {
      const scriptHeader = Buffer.from('<?php echo "evil"; ?>');
      assert.equal(isValidMagicBytes(scriptHeader), false);
    });
  });

  describe('Zod Schema Request Validation', () => {
    test('Validates compliant user registration payload', () => {
      const valid = registerSchema.safeParse({
        name: 'Taha Saleem',
        email: 'taha@campus.edu',
        password: 'password123',
        room: '204',
      });
      assert.equal(valid.success, true);
    });

    test('Rejects invalid email format and short password', () => {
      const invalid = registerSchema.safeParse({
        name: 'Taha',
        email: 'not-an-email',
        password: '123',
      });
      assert.equal(invalid.success, false);
      const issues = invalid.error?.issues || invalid.error?.errors || [];
      assert.ok(issues.some((e) => e.path.includes('email')));
      assert.ok(issues.some((e) => e.path.includes('password')));
    });

    test('Validates complaint creation with proper ObjectId', () => {
      const valid = createComplaintSchema.safeParse({
        title: 'AC unit is leaking water',
        category: '6a9549cce2f4e394240f3dab',
        location: 'Room 204',
        description: 'Water dripping continuously onto desk',
      });
      assert.equal(valid.success, true);
    });

    test('Rejects invalid complaint category ID format', () => {
      const invalid = createComplaintSchema.safeParse({
        title: 'AC unit is leaking',
        category: 'invalid-id-format',
        location: 'Room 204',
      });
      assert.equal(invalid.success, false);
    });

    test('Validates bulk status update array', () => {
      const valid = bulkStatusSchema.safeParse({
        complaintIds: ['6a9549cce2f4e394240f3dab', '6a9549cce2f4e394240f3da8'],
        status: 'assigned',
        remark: 'Assigned to morning team',
      });
      assert.equal(valid.success, true);
    });
  });
});
