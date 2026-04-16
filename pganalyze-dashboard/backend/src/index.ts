import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { requestLogger, errorHandler } from './middleware/errorHandler';
import overviewRouter from './routes/overview';
import queriesRouter from './routes/queries';
import indexesRouter from './routes/indexes';
import tablesRouter from './routes/tables';
import vacuumRouter from './routes/vacuum';
import connectionsRouter from './routes/connections';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(express.json());
app.use(requestLogger);

app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

app.use('/api/overview', overviewRouter);
app.use('/api/queries', queriesRouter);
app.use('/api/indexes', indexesRouter);
app.use('/api/tables', tablesRouter);
app.use('/api/vacuum', vacuumRouter);
app.use('/api/connections', connectionsRouter);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`[${new Date().toISOString()}] pganalyze-dashboard API running on port ${PORT}`);
});
