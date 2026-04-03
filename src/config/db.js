const mongoose = require('mongoose');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isRetryableMongoError = (err) => {
  if (!err) return false;

  const message = String(err.message || '').toLowerCase();

  return (
    message.includes('tlsv1 alert internal error') ||
    message.includes('ssl3_read_bytes') ||
    message.includes('mongo network') ||
    message.includes('server selection') ||
    message.includes('econnreset') ||
    message.includes('etimedout') ||
    message.includes('ehostunreach') ||
    message.includes('enotfound')
  );
};

const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;
  const maxRetries = Number(process.env.MONGO_CONNECT_RETRIES || 5);
  const retryDelayMs = Number(process.env.MONGO_CONNECT_RETRY_DELAY_MS || 1500);

  if (!mongoUri) {
    throw new Error('MONGO_URI is not defined in environment variables');
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      await mongoose.connect(mongoUri, {
        autoIndex: true,
        serverSelectionTimeoutMS: 15000,
        connectTimeoutMS: 15000
      });
      console.log('MongoDB connected');
      return mongoose.connection;
    } catch (err) {
      const canRetry = isRetryableMongoError(err) && attempt < maxRetries;

      if (!canRetry) {
        throw err;
      }

      const waitMs = retryDelayMs * attempt;
      console.warn(
        `MongoDB connection failed (attempt ${attempt}/${maxRetries}): ${err.message}`
      );
      console.warn(`Retrying MongoDB connection in ${waitMs}ms...`);

      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }

      await sleep(waitMs);
    }
  }
};

module.exports = connectDB;
