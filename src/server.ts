import express from 'express';
import cors from 'cors';
import { getPrinters } from './printer';
import { printQueue } from './queue';
import { logger } from './logger';

const app = express();
const PORT = process.env.PORT || 4567;

// Security middleware: reject external requests
app.use((req, res, next) => {
  const ip = req.ip || req.socket.remoteAddress;
  if (ip && (ip === '127.0.0.1' || ip === '::1' || ip.includes('127.0.0.1') || ip === '::ffff:127.0.0.1')) {
    next();
  } else {
    logger.warn(`Rejected external request from ${ip}`);
    res.status(403).json({ error: 'Access denied. Localhost only.' });
  }
});

app.use(cors({
  origin: '*'
}));

app.use(express.json({ limit: '10mb' }));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', version: '1.0.0', agent: 'Restaurant Print Agent' });
});

app.get('/printers', (req, res) => {
  try {
    const printers = getPrinters();
    res.json(printers);
  } catch (err: any) {
    logger.error({ err }, 'Error getting printers');
    res.status(500).json({ error: err.message });
  }
});

app.post('/print', (req, res) => {
  const { printerName, commands } = req.body;
  if (!printerName || !commands || !Array.isArray(commands)) {
    return res.status(400).json({ error: 'Invalid payload. "printerName" and "commands" array are required.' });
  }

  try {
    const jobId = printQueue.addJob(printerName, commands);
    res.json({ success: true, jobId, message: 'Print job queued successfully.' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/print/raw', (req, res) => {
  const { printerName, rawBase64 } = req.body;
  if (!printerName || !rawBase64) {
    return res.status(400).json({ error: 'Invalid payload. "printerName" and "rawBase64" are required.' });
  }

  try {
    const rawData = Buffer.from(rawBase64, 'base64');
    const jobId = printQueue.addJob(printerName, undefined, rawData);
    res.json({ success: true, jobId, message: 'Raw print job queued successfully.' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/queue', (req, res) => {
  res.json(printQueue.getQueue());
});

app.delete('/queue/:id', (req, res) => {
  const { id } = req.params;
  const removed = printQueue.removeJob(id);
  res.json({ success: removed, message: removed ? 'Job removed' : 'Job not found' });
});

app.post('/cancel/:id', (req, res) => {
  const { id } = req.params;
  const removed = printQueue.removeJob(id);
  res.json({ success: removed, message: removed ? 'Job cancelled' : 'Job not found' });
});

app.listen(Number(PORT), '127.0.0.1', () => {
  logger.info(`Restaurant Print Agent running on http://127.0.0.1:${PORT}`);
});
