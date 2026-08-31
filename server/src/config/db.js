const mongoose = require('mongoose');

/**
 * Connect to MongoDB. Falls back to a local instance so the project runs
 * out of the box without an Atlas account.
 */
async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/complaint_system';

  mongoose.set('strictQuery', true);

  try {
    const conn = await mongoose.connect(uri);
    console.log(`✅ MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (err) {
    console.error('❌ MongoDB connection failed:', err.message);
    console.error('   Is MongoDB running? Try:  net start MongoDB');
    process.exit(1);
  }
}

module.exports = connectDB;
