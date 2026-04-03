const { body, validationResult } = require('express-validator');

const createTransactionValidator = [
  body('amount')
    .isFloat({ gt: 0 })
    .withMessage('Amount must be a positive number'),
  body('type')
    .isIn(['income', 'expense'])
    .withMessage('Type must be income or expense'),
  body('category').notEmpty().withMessage('Category is required'),
  body('date')
    .optional()
    .isISO8601()
    .withMessage('Date must be a valid date')
    .toDate(),
  body('description').optional().isString()
];

const updateTransactionValidator = [
  body('amount')
    .optional()
    .isFloat({ gt: 0 })
    .withMessage('Amount must be a positive number'),
  body('type')
    .optional()
    .isIn(['income', 'expense'])
    .withMessage('Type must be income or expense'),
  body('category')
    .optional()
    .notEmpty()
    .withMessage('Category is required'),
  body('date')
    .optional()
    .isISO8601()
    .withMessage('Date must be a valid date')
    .toDate(),
  body('description').optional().isString()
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
  createTransactionValidator,
  updateTransactionValidator,
  handleValidation
};
