const mongoose = require('mongoose');

async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGO_URI is missing. Add it to server/.env');
  }

  // Fail after 10 seconds instead of the 30 second default, so a wrong
  // connection string or blocked IP address is noticed quickly.
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
}

function isDBConnected() {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected;
}

module.exports = { connectDB, isDBConnected };
