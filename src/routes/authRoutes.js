const express = require('express');
const authController = require('../controllers/authController');
const {
  registerValidator,
  loginValidator,
  refreshTokenValidator,
  logoutValidator,
  handleValidation
} = require('../validators/authValidator');
const {
  registerRateLimiter,
  loginRateLimiter
} = require('../middlewares/rateLimiters');

const router = express.Router();

router.post(
  '/register',
  registerRateLimiter,
  registerValidator,
  handleValidation,
  authController.register
);

router.post(
  '/login',
  loginRateLimiter,
  loginValidator,
  handleValidation,
  authController.login
);

router.post(
  '/refresh-token',
  refreshTokenValidator,
  handleValidation,
  authController.refreshToken
);

router.post('/logout', logoutValidator, handleValidation, authController.logout);

module.exports = router;
