const jwt = require('jsonwebtoken');

/**
 * Sign a JWT for a user. The role is included so the Socket.io handshake can
 * put the connection in the right rooms without an extra database read.
 */
function generateToken(user) {
  return jwt.sign(
    { id: String(user._id), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

module.exports = { generateToken, verifyToken };
