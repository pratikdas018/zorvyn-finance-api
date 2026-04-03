const { body, validationResult } = require('express-validator');

const registerValidator = [
  body('name').notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Must be a valid email'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
  body('role')
    .optional()
    .isIn(['viewer', 'analyst', 'admin'])
    .withMessage('Role must be viewer, analyst, or admin')
];

const loginValidator = [
  body('email').isEmail().withMessage('Must be a valid email'),
  body('password').notEmpty().withMessage('Password is required')
];

const refreshTokenValidator = [
  body('refreshToken').notEmpty().withMessage('refreshToken is required')
];

const logoutValidator = [
  body('refreshToken').notEmpty().withMessage('refreshToken is required')
];

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const err = new Error('Validation error');
    err.statusCode = 400;
    err.errors = errors.array().map((error) => ({
      field: error.param || error.path || 'field',
      message: error.msg
    }));
    return next(err);
  }
  return next();
};

module.exports = {
  registerValidator,
  loginValidator,
  refreshTokenValidator,
  logoutValidator,
  handleValidation
};
