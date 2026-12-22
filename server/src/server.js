// Load .env first, because app.js reads environment variables when it is imported.
require('dotenv').config({ quiet: true });

const app = require('./app');
const { connectDB } = require('./config/db');

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await connectDB(process.env.MONGO_URI);
    console.log('MongoDB connected');

    app.listen(PORT, (err) => {
      if (err) {
        console.error(`Could not start the server: ${err.message}`);
        process.exit(1);
      }
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error(`Could not connect to MongoDB: ${err.message}`);
    process.exit(1);
  }
}

start();
