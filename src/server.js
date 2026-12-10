process.env.TZ = 'Asia/Jakarta';

import app from './app.js';
import { env } from './config/env.js';

app.listen(env.port, () => {
  console.log(`Server berjalan di http://localhost:${env.port}/api/v1/health`);
});