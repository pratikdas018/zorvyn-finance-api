const Transaction = require('../models/Transaction');

const getSummary = async (req, res, next) => {
  try {
    const result = await Transaction.aggregate([
      {
        $group: {
          _id: null,
          totalIncome: {
            $sum: {
              $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0]
            }
          },
          totalExpenses: {
            $sum: {
              $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0]
            }
          },
          totalTransactions: { $sum: 1 }
        }
      }
    ]);

    const summary = result[0] || {
      totalIncome: 0,
      totalExpenses: 0,
      totalTransactions: 0
    };

    return res.status(200).json({
      success: true,
      data: {
        totalIncome: summary.totalIncome,
        totalExpenses: summary.totalExpenses,
        netBalance: summary.totalIncome - summary.totalExpenses,
        totalTransactions: summary.totalTransactions
      },
      message: 'Dashboard summary fetched successfully'
    });
  } catch (err) {
    return next(err);
  }
};

const getCategoryBreakdown = async (req, res, next) => {
  try {
    const breakdown = await Transaction.aggregate([
      {
        $group: {
          _id: '$category',
          total: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      },
      {
        $project: {
          _id: 0,
          category: '$_id',
          total: 1,
          count: 1
        }
      },
      { $sort: { total: -1 } }
    ]);

    return res.status(200).json({
      success: true,
      data: breakdown,
      message: 'Category breakdown fetched successfully'
    });
  } catch (err) {
    return next(err);
  }
};

const getMonthlyTrends = async (req, res, next) => {
  try {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 11, 1);

    const trends = await Transaction.aggregate([
      {
        $match: {
          date: { $gte: start, $lte: now }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$date' },
            month: { $month: '$date' }
          },
          income: {
            $sum: {
              $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0]
            }
          },
          expense: {
            $sum: {
              $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0]
            }
          }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    const trendMap = new Map();
    trends.forEach((entry) => {
      const month = String(entry._id.month).padStart(2, '0');
      const key = `${entry._id.year}-${month}`;
      trendMap.set(key, { income: entry.income, expense: entry.expense });
    });

    // Build a fixed 12-month window so the frontend always gets consistent months.
    const response = [];
    for (let i = 0; i < 12; i += 1) {
      const date = new Date(start.getFullYear(), start.getMonth() + i, 1);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const values = trendMap.get(monthKey) || { income: 0, expense: 0 };

      response.push({
        month: monthKey,
        income: values.income,
        expense: values.expense
      });
    }

    return res.status(200).json({
      success: true,
      data: response,
      message: 'Monthly trends fetched successfully'
    });
  } catch (err) {
    return next(err);
  }
};

const getRecentActivity = async (req, res, next) => {
  try {
    const transactions = await Transaction.find()
      .sort({ date: -1 })
      .limit(10)
      .lean();

    return res.status(200).json({
      success: true,
      data: transactions,
      message: 'Recent activity fetched successfully'
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getSummary,
  getCategoryBreakdown,
  getMonthlyTrends,
  getRecentActivity
};
