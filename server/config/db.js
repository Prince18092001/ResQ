const mongoose = require('mongoose');

let memoryServer = null;

/**
 * Connect to MongoDB using MONGO_URI.
 * If local MongoDB is unreachable and USE_IN_MEMORY_FALLBACK is enabled,
 * starts an in-memory MongoDB instance so the full Mongoose stack runs cleanly.
 */
async function connectDB() {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/resq_emergency';
  const allowFallback = process.env.USE_IN_MEMORY_FALLBACK !== 'false';

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log(`[DB] Connected to MongoDB at ${mongoUri}`);
    return { mode: 'external', uri: mongoUri };
  } catch (err) {
    if (!allowFallback) {
      console.error('[DB] MongoDB connection failed:', err.message);
      throw err;
    }

    console.warn(`[DB] External MongoDB unavailable (${err.message}). Starting embedded MongoDB Memory Server...`);
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const memUri = memoryServer.getUri('resq_emergency');
    await mongoose.connect(memUri);
    console.log(`[DB] Connected to embedded MongoDB at ${memUri}`);
    return { mode: 'memory', uri: memUri };
  }
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
