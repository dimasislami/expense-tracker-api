import express from 'express';
import routes from './routes/index.js';
import { errorHandler } from './middlewares/error.middleware.js';
import { ApiError } from './utils/apiError.js';
import { requestLogMiddleware } from './utils/logger.js';
import { validateJsonHeaders, validateJsonBody } from './middlewares/json.middleware.js';
import cors from 'cors';

const app = express();

app.use(requestLogMiddleware);

// CORS harus di atas middleware validasi header agar preflight OPTIONS berjalan lancar
app.use(
  cors({
    origin: ['http://localhost:3001', 'http://127.0.0.1:3001'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Workspace-Id'],
    credentials: true,
  })
);

app.use(validateJsonHeaders);

// Body parser
app.use(express.json());
app.use(validateJsonBody);

// Mount API v1 routes
app.use('/api/v1', routes);

// 404 Handler untuk route yang tidak terdaftar
app.use((req, res, next) => {
  next(new ApiError(404, `Endpoint ${req.originalUrl}  not found.`));
});

// Global Error Handler
app.use(errorHandler);

export default app;