const Transaction = require('../models/Transaction');

const createTransaction = async (req, res, next) => {
  try {
    const { amount, type, category, date, description } = req.body;

    const transaction = await Transaction.create({
      amount,
      type,
      category,
      date,
      description,
      createdBy: req.user.id
    });

    return res.status(201).json({
      success: true,
      data: transaction,
      message: 'Transaction created successfully'
    });
  } catch (err) {
    return next(err);
  }
};

const getTransactions = async (req, res, next) => {
  try {
    const { type, category, startDate, endDate } = req.query;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit, 10) || 10, 1);
    const skip = (page - 1) * limit;

    const filter = {};
    if (type) filter.type = type;
    if (category) filter.category = category;

    if (startDate || endDate) {
      filter.date = {};

      if (startDate) {
        const parsedStart = new Date(startDate);
        if (Number.isNaN(parsedStart.getTime())) {
          const err = new Error('startDate must be a valid date');
          err.statusCode = 400;
          return next(err);
        }
        filter.date.$gte = parsedStart;
      }

      if (endDate) {
        const parsedEnd = new Date(endDate);
        if (Number.isNaN(parsedEnd.getTime())) {
          const err = new Error('endDate must be a valid date');
          err.statusCode = 400;
          return next(err);
        }
        filter.date.$lte = parsedEnd;
      }
    }

    const [transactions, total] = await Promise.all([
      Transaction.find(filter)
        .sort({ date: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Transaction.countDocuments(filter)
    ]);

    const totalPages = Math.ceil(total / limit) || 1;

    return res.status(200).json({
      success: true,
      data: {
        data: transactions,
        page,
        limit,
        total,
        totalPages
      },
      message: 'Transactions fetched successfully'
    });
  } catch (err) {
    return next(err);
  }
};

const getTransactionById = async (req, res, next) => {
  try {
    const transaction = await Transaction.findById(req.params.id).lean();

    if (!transaction) {
      const err = new Error('Transaction not found');
      err.statusCode = 404;
      return next(err);
    }

    return res.status(200).json({
      success: true,
      data: transaction,
      message: 'Transaction fetched successfully'
    });
  } catch (err) {
    return next(err);
  }
};

const updateTransaction = async (req, res, next) => {
  try {
    const { amount, type, category, date, description } = req.body;
    const update = {};

    if (amount !== undefined) update.amount = amount;
    if (type !== undefined) update.type = type;
    if (category !== undefined) update.category = category;
    if (date !== undefined) update.date = date;
    if (description !== undefined) update.description = description;

    if (Object.keys(update).length === 0) {
      const err = new Error('No valid fields provided for update');
      err.statusCode = 400;
      return next(err);
    }

    const transaction = await Transaction.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true
    }).lean();

    if (!transaction) {
      const err = new Error('Transaction not found');
      err.statusCode = 404;
      return next(err);
    }

    return res.status(200).json({
      success: true,
      data: transaction,
      message: 'Transaction updated successfully'
    });
  } catch (err) {
    return next(err);
  }
};

const deleteTransaction = async (req, res, next) => {
  try {
    const transaction = await Transaction.findByIdAndUpdate(
      req.params.id,
      { isDeleted: true },
      { new: true }
    ).lean();

    if (!transaction) {
      const err = new Error('Transaction not found');
      err.statusCode = 404;
      return next(err);
    }

    return res.status(200).json({
      success: true,
      data: transaction,
      message: 'Transaction deleted successfully'
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  createTransaction,
  getTransactions,
  getTransactionById,
  updateTransaction,
  deleteTransaction
};
