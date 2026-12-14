import mongoose from 'mongoose'

export function covers() {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'covers' })
}
