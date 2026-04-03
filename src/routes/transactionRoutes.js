const express = require('express');
const transactionController = require('../controllers/transactionController');
const auth = require('../middlewares/auth');
const roleGuard = require('../middlewares/roleGuard');
const {
  createTransactionValidator,
  updateTransactionValidator,
  handleValidation
} = require('../validators/transactionValidator');

const router = express.Router();

router.use(auth);

router.post(
  '/',
  roleGuard(['admin']),
  createTransactionValidator,
  handleValidation,
  transactionController.createTransaction
);

router.get(
  '/',
  roleGuard(['viewer', 'analyst', 'admin']),
  transactionController.getTransactions
);

router.get(
  '/:id',
  roleGuard(['viewer', 'analyst', 'admin']),
  transactionController.getTransactionById
);

router.put(
  '/:id',
  roleGuard(['admin']),
  updateTransactionValidator,
  handleValidation,
  transactionController.updateTransaction
);

router.delete(
  '/:id',
  roleGuard(['admin']),
  transactionController.deleteTransaction
);

module.exports = router;
