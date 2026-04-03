require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Transaction = require('./models/Transaction');

const seed = async () => {
  try {
    await connectDB();

    await User.deleteMany({});
    await Transaction.deleteMany({});

    const users = await User.create([
      {
        name: 'Zorvyn Admin',
        email: 'admin@zorvyn.com',
        password: 'Admin@123',
        role: 'admin'
      },
      {
        name: 'Zorvyn Analyst',
        email: 'analyst@zorvyn.com',
        password: 'Analyst@123',
        role: 'analyst'
      },
      {
        name: 'Zorvyn Viewer',
        email: 'viewer@zorvyn.com',
        password: 'Viewer@123',
        role: 'viewer'
      }
    ]);

    const adminUser = users.find((user) => user.role === 'admin');

    const categories = [
      'salary',
      'food',
      'rent',
      'utilities',
      'investment',
      'transport',
      'health',
      'entertainment'
    ];

    const transactions = Array.from({ length: 20 }).map((_, index) => {
      const type = Math.random() > 0.5 ? 'income' : 'expense';
      const amount = Number((Math.random() * 5000 + 100).toFixed(2));
      const category = categories[index % categories.length];
      const daysAgo = Math.floor(Math.random() * 365);
      const date = new Date();
      date.setDate(date.getDate() - daysAgo);

      return {
        amount,
        type,
        category,
        date,
        description: `Sample ${type} - ${category}`,
        createdBy: adminUser._id
      };
    });

    await Transaction.insertMany(transactions);

    console.log('Seed completed. Credentials:');
    console.log('Admin   -> admin@zorvyn.com / Admin@123');
    console.log('Analyst -> analyst@zorvyn.com / Analyst@123');
    console.log('Viewer  -> viewer@zorvyn.com / Viewer@123');

    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err.message);
    await mongoose.connection.close();
    process.exit(1);
  }
};

seed();
