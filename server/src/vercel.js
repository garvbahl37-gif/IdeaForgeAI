// Vercel entrypoint: export the Express app instead of listening on a port.
import { createApp } from './app.js';
import { migrate } from './db/pool.js';

await migrate();

export default createApp();
