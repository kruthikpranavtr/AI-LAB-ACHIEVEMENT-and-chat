const jwt = require('jsonwebtoken');
const jwtSecret = require('../config/jwtSecret');

/**
 * Generate a signed JWT token containing userId and role
 * @param {Object} user - User document or object with _id and role
 * @returns {String} Signed JWT
 */
const generateToken = (user) => {
  const payload = {
    userId: user._id ? user._id.toString() : user.id,
    role: user.role || 'member',
  };

  const secret = jwtSecret();
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

  return jwt.sign(payload, secret, { expiresIn });
};

module.exports = generateToken;
