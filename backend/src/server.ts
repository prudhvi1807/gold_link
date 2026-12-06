import { env } from './config/env';
import { prisma } from './config/prisma';
import { createApp } from './app';

const app = createApp({ db: prisma });

const server = app.listen(env.PORT, () => {
  console.log(`GoldLink API server listening on port ${env.PORT} (${env.NODE_ENV})`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}, shutting down GoldLink API...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

