const crypto = require('crypto');

/**
 * The signing secret comes only from the environment. A secret written in the
 * source code of a public repository would let anyone create login tokens.
 */
let devSecret;
const jwtSecret = () => {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production.');
  }
  if (!devSecret) {
    devSecret = crypto.randomBytes(32).toString('hex');
    console.warn('[Auth] JWT_SECRET is not set; using a temporary one. Logins reset on restart.');
  }
  return devSecret;
};

module.exports = jwtSecret;
