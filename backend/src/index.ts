import 'dotenv/config';
import { app } from './app.js';
import { cleanupInterruptedJobs } from './jobs.js';
import { logger } from './logger.js';

const PORT = parseInt(process.env.PORT || '8000', 10);

async function startServer() {
  // Mark any stuck jobs as failed on startup
  await cleanupInterruptedJobs();

  app.listen(PORT, () => {
    logger.info({ port: PORT }, 'whatcleothinks API listening');
  });
}

startServer().catch((err) => {
  logger.fatal({ errMessage: err?.message || 'Failed to start server' }, 'Fatal startup error');
  process.exit(1);
});

