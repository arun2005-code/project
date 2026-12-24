const mongoose = require('mongoose');

let cachedPromise = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const uri = process.env.MONGO_URI || (!process.env.VERCEL ? 'mongodb://127.0.0.1:27017/gopitech_hrms' : '');
  if (!uri) {
    const err = new Error('MONGO_URI environment variable is not configured on the server.');
    err.statusCode = 503;
    throw err;
  }

  try {
    if (!cachedPromise) {
      cachedPromise = mongoose.connect(uri, {
        autoIndex: true,
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 8000,
      });
    }
    const conn = await cachedPromise;
    if (!process.env.VERCEL) {
      console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    }
    return conn;
  } catch (err) {
    cachedPromise = null;
    if (process.env.VERCEL) {
      err.statusCode = 503;
      throw err;
    }
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  }
};

module.exports = connectDB;
