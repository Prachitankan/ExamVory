import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

let isConnected = false;

export const connectDB = async () => {
  const customUri = process.env.MONGODB_URI;

  // 1. Primary: If MONGODB_URI is provided (e.g. MongoDB Atlas cluster)
  if (customUri && !customUri.includes('127.0.0.1:27017')) {
    try {
      const sanitized = customUri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');
      console.log(`[Database] Connecting to MongoDB Atlas cluster at: ${sanitized}...`);

      await mongoose.connect(customUri, {
        serverSelectionTimeoutMS: 15000,
        connectTimeoutMS: 15000,
        socketTimeoutMS: 45000,
        retryWrites: true,
        w: 'majority'
      });

      isConnected = true;
      console.log(`✅ [Database] Successfully connected to MongoDB Atlas cluster (${mongoose.connection.name})`);
      setupConnectionHandlers();
      return true;
    } catch (err) {
      console.warn(`\n⚠️  [Database] MongoDB Atlas connection failed: ${err.message}`);
      if (err.message.includes('Could not connect to any servers') || err.message.includes('whitelist') || err.message.includes('ETIMEDOUT')) {
        console.warn(`💡 [Database] Action required in MongoDB Atlas:`);
        console.warn(`   1. Go to https://cloud.mongodb.com -> "Network Access"`);
        console.warn(`   2. Click "Add IP Address" -> select "Allow Access From Anywhere" (0.0.0.0/0).`);
        console.warn(`   Temporarily falling back to local MongoDB daemon...\n`);
      }
    }
  }

  // 2. Fallback: Local MongoDB daemon on 127.0.0.1:27017
  try {
    console.log('[Database] Connecting to local MongoDB at mongodb://127.0.0.1:27017/freemockmaster...');
    await mongoose.connect('mongodb://127.0.0.1:27017/freemockmaster', {
      serverSelectionTimeoutMS: 3000,
      connectTimeoutMS: 3000
    });
    isConnected = true;
    console.log('✅ [Database] Connected to local MongoDB at mongodb://127.0.0.1:27017/freemockmaster');
    setupConnectionHandlers();
    return true;
  } catch (err) {
    isConnected = false;
    console.error('❌ [Database] Failed to connect to MongoDB:', err.message);
    throw new Error('Database connection failed: ' + err.message);
  }
};

function setupConnectionHandlers() {
  mongoose.connection.on('disconnected', () => {
    isConnected = false;
    console.warn('⚠️  [Database] MongoDB disconnected.');
  });

  mongoose.connection.on('reconnected', () => {
    isConnected = true;
    console.log('🔄 [Database] MongoDB reconnected.');
  });

  mongoose.connection.on('error', (err) => {
    console.error('❌ [Database] MongoDB connection error:', err.message);
  });
}

export const isMongoConnected = () => {
  return isConnected && mongoose.connection.readyState === 1;
};

export const closeDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

export default { connectDB, isMongoConnected, closeDB };
