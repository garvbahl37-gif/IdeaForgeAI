import { createApp } from './app.js';
import { config } from './config.js';
import { migrate, pool } from './db/pool.js';

await migrate();
const server = createApp().listen(config.port, () => {
  console.log(`IdeaForge API listening on http://localhost:${config.port} (ML at ${config.mlUrl})`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => pool.end().then(() => process.exit(0)));
  });
}
