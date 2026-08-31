// Load environment variables before anything else reads process.env.
require('dotenv').config();

const http = require('http');
const app = require('./src/app');
const connectDB = require('./src/config/db');
const { initSocket } = require('./src/utils/socket');
const { startSlaWorker } = require('./src/utils/slaWorker');

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();

  // Socket.io needs the raw HTTP server, not the Express app.
  const server = http.createServer(app);
  initSocket(server);

  // Background SLA breach detection worker
  startSlaWorker();

  server.listen(PORT, () => {
    console.log(`🚀 API      http://localhost:${PORT}`);
    console.log(`🔌 Sockets  ready`);
    console.log(`⏱️ SLA      monitoring active`);
    console.log(`🌐 Client   ${process.env.CLIENT_URL || 'http://localhost:5173'}`);
  });
}

start();

// Surface async failures instead of dying silently.
process.on('unhandledRejection', (err) => {
  console.error('💥 Unhandled rejection:', err.message);
});
