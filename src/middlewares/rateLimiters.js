const rateLimit = require('express-rate-limit');

const windowMs = Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000);
const loginMax = Number(process.env.AUTH_RATE_LIMIT_MAX_LOGIN || 10);
const registerMax = Number(process.env.AUTH_RATE_LIMIT_MAX_REGISTER || 5);

const createAuthLimiter = (max, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message,
      errors: []
    }
  });

const loginRateLimiter = createAuthLimiter(
  loginMax,
  'Too many login attempts. Please try again later.'
);

const registerRateLimiter = createAuthLimiter(
  registerMax,
  'Too many registration attempts. Please try again later.'
);

module.exports = {
  loginRateLimiter,
  registerRateLimiter
};
