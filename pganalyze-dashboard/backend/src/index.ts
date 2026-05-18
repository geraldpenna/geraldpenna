import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { requestLogger, errorHandler } from './middleware/errorHandler';

// Initialize store and seed
import './db/store';
import authRouter, { seedAdminIfEmpty } from './routes/auth';
import dbConnectionsRouter from './routes/dbConnections';
import metricsRouter from './routes/metrics';
import alertsRouter from './routes/alerts';
import explainRouter from './routes/explain';
import overviewRouter from './routes/overview';
import queriesRouter from './routes/queries';
import indexesRouter from './routes/indexes';
import tablesRouter from './routes/tables';
import vacuumRouter from './routes/vacuum';
import connectionsRouter from './routes/connections';
import indexAdvisorRouter from './routes/indexAdvisor';
import { startCollector } from './collector';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(express.json());
app.use(requestLogger);

app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// Auth (public login endpoint)
app.use('/api/auth', authRouter);

// Admin: manage registered DB connections
app.use('/api/db-connections', dbConnectionsRouter);

// Metrics history and alerts (not per-connection-scoped)
app.use('/api/metrics', metricsRouter);
app.use('/api/alerts', alertsRouter);

// Per-connection monitoring routes — all scoped under /api/db/:connId/...
app.use('/api/db/:connId/overview', overviewRouter);
app.use('/api/db/:connId/queries', queriesRouter);
app.use('/api/db/:connId/indexes', indexesRouter);
app.use('/api/db/:connId/tables', tablesRouter);
app.use('/api/db/:connId/vacuum', vacuumRouter);
app.use('/api/db/:connId/connections', connectionsRouter);
app.use('/api/db/:connId/explain', explainRouter);
app.use('/api/db/:connId/index-advisor', indexAdvisorRouter);

app.use(errorHandler);

seedAdminIfEmpty();
startCollector();

app.listen(PORT, () => {
  console.log(`[${new Date().toISOString()}] pganalyze-dashboard API running on port ${PORT}`);
});
