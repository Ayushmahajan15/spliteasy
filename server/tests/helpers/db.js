const os = require('os');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// The first run downloads a MongoDB binary, which can take several minutes.
const START_TIMEOUT_MS = 540000;

let mongo;

async function connectTestDB() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri(), {
    serverSelectionTimeoutMS: 5000,
    // The MongoDB driver loads `os` with a dynamic import(), which Jest blocks.
    // Without it the driver sends incomplete details and the server refuses to connect.
    runtimeAdapters: { os },
  });
  // Wait for the indexes, because the duplicate email tests depend on them.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

async function clearTestDB() {
  await Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({})));
}

async function disconnectTestDB() {
  await mongoose.disconnect();
  if (mongo) {
    await mongo.stop();
  }
}

module.exports = { START_TIMEOUT_MS, connectTestDB, clearTestDB, disconnectTestDB };
