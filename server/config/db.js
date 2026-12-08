const mongoose = require('mongoose');
const env = require('./env');

async function connectDB() {
  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log('MongoDB connected');
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    console.error('Troubleshooting hints:');
    console.error('  (a) Check the password in MONGO_URI and URL-encode special characters (@ # / : ?).');
    console.error('  (b) In MongoDB Atlas > Network Access, allow your current IP or 0.0.0.0/0 for your hosting server.');
    console.error('  (c) Verify the database user exists and has readWrite permissions on the "bricks" database.');
    throw err;
  }
}

module.exports = { connectDB };
