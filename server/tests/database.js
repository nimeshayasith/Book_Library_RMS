import mongoose from 'mongoose'
import { beforeAll, afterAll } from 'vitest'
import { MongoMemoryReplSet } from 'mongodb-memory-server-core'

// Each suite owns a disposable replica set. Never read the application's MONGODB_URI here.
export function useTestDatabase(name) {
  let replica

  beforeAll(async () => {
    replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
    await mongoose.connect(replica.getUri(name))
  }, 30 * 60 * 1000) // The first run may need to download MongoDB.

  afterAll(async () => {
    await mongoose.disconnect()
    await replica?.stop()
  }, 30000)
}
