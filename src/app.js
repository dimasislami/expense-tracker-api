import express from 'express';
import routes from './routes/index.js';
import { errorHandler } from './middlewares/error.middleware.js';
import { ApiError } from './utils/apiError.js';

const app = express();

// Body parser
app.use(express.json());

// Mount API v1 routes
app.use('/api/v1', routes);

// 404 Handler untuk route yang tidak terdaftar
app.use((req, res, next) => {
  next(new ApiError(404, `Endpoint ${req.originalUrl} tidak ditemukan`));
});

// Global Error Handler
app.use(errorHandler);

export default app;