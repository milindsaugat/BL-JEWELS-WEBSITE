import mongoose from 'mongoose';

let isDbConnected = false;
let cachedPromise = null;
let listenersBound = false;

export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    isDbConnected = true;
    return mongoose.connection;
  }

  if (cachedPromise) {
    return cachedPromise;
  }

  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    console.warn('⚠️ No MONGO_URI environment variable detected. Running in memory fallback mode.');
    isDbConnected = false;
    return null;
  }

  mongoose.set('strictQuery', false);

  if (!listenersBound) {
    listenersBound = true;
    mongoose.connection.on('disconnected', () => {
      isDbConnected = false;
      cachedPromise = null;
    });
    mongoose.connection.on('connected', () => {
      isDbConnected = true;
    });
    mongoose.connection.on('error', () => {
      isDbConnected = false;
      cachedPromise = null;
    });
  }

  cachedPromise = mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
  }).then(async (conn) => {
    isDbConnected = conn.connection.readyState === 1;
    console.log(`✦ MongoDB Atlas Connected: ${conn.connection.host}`);
    console.log(`✦ Database: ${conn.connection.name}`);

    return conn;
  }).catch((error) => {
    isDbConnected = false;
    cachedPromise = null;
    console.warn(`⚠️ MongoDB connection note: ${error.message}`);
    console.warn('ℹ️ BL Jewels server will run with mock/in-memory data fallback mode enabled.');
    return null;
  });

  return cachedPromise;
};

export const getDbStatus = () => isDbConnected && mongoose.connection.readyState === 1;
