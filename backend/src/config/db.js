import mongoose from 'mongoose';
import dns from 'dns';

// Fix Windows DNS resolution for MongoDB Atlas SRV records
if (process.platform === 'win32' && dns && typeof dns.setServers === 'function') {
  try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  } catch (e) {
    // Ignore if system restricts custom DNS servers
  }
}

// Reused across invocations of a warm serverless function.
let connectionPromise = null;

export async function connectDB() {
  if (mongoose.connection.readyState === 1) return;
  if (connectionPromise) return connectionPromise;

  const mongoUri =
    process.env.MONGODB_URI ||
    process.env.MONGO_URI ||
    process.env.MONGODB_ATLAS ||
    'mongodb://127.0.0.1:27017/nexomanager';

  connectionPromise = mongoose
    .connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    })
    .then(() => {
      console.log('Connected to MongoDB');
    })
    .catch((err) => {
      connectionPromise = null;
      console.error('MongoDB connection error:', err.message);
      throw err;
    });

  return connectionPromise;
}
