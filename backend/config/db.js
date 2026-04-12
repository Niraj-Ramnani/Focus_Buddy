const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`Error connecting to Atlas MongoDB: ${error.message}`);
    console.error('Strict mode is active. Application will exit since MongoDB Atlas connection failed.');
    process.exit(1);
  }
};

module.exports = connectDB;
