import mongoose from 'mongoose';

let gridFSBucket = null;

/**
 * Connect to MongoDB via Mongoose and initialize the GridFS bucket for media storage.
 */
export async function connectDB() {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/webos';

  mongoose.connection.once('open', () => {
    gridFSBucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
      bucketName: 'media',
    });
    console.log('[DB] MongoDB connected & GridFSBucket("media") initialized');
  });

  mongoose.connection.on('error', (err) => {
    console.error('[DB] MongoDB connection error:', err.message);
  });

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 5000,
  });
  return mongoose.connection;
}

/**
 * Return the active GridFSBucket instance once MongoDB is connected.
 */
export function getGridFSBucket() {
  if (!gridFSBucket) {
    throw new Error('GridFSBucket is not initialized yet');
  }
  return gridFSBucket;
}

/**
 * Return human-readable MongoDB connection state.
 */
export function getDBStatus() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  return states[mongoose.connection.readyState] || 'unknown';
}
