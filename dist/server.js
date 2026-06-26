"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const printer_1 = require("./printer");
const queue_1 = require("./queue");
const logger_1 = require("./logger");
const app = (0, express_1.default)();
const PORT = process.env.PORT || 4567;
// Security middleware: reject external requests
app.use((req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress;
    if (ip && (ip === '127.0.0.1' || ip === '::1' || ip.includes('127.0.0.1') || ip === '::ffff:127.0.0.1')) {
        next();
    }
    else {
        logger_1.logger.warn(`Rejected external request from ${ip}`);
        res.status(403).json({ error: 'Access denied. Localhost only.' });
    }
});
app.use((0, cors_1.default)({
    origin: '*'
}));
app.use(express_1.default.json({ limit: '10mb' }));
app.get('/health', (req, res) => {
    res.json({ status: 'ok', version: '1.0.0', agent: 'Restaurant Print Agent' });
});
app.get('/printers', (req, res) => {
    try {
        const printers = (0, printer_1.getPrinters)();
        res.json(printers);
    }
    catch (err) {
        logger_1.logger.error({ err }, 'Error getting printers');
        res.status(500).json({ error: err.message });
    }
});
app.post('/print', (req, res) => {
    const { printerName, commands } = req.body;
    if (!printerName || !commands || !Array.isArray(commands)) {
        return res.status(400).json({ error: 'Invalid payload. "printerName" and "commands" array are required.' });
    }
    try {
        const jobId = queue_1.printQueue.addJob(printerName, commands);
        res.json({ success: true, jobId, message: 'Print job queued successfully.' });
    }
    catch (err) {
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
        const jobId = queue_1.printQueue.addJob(printerName, undefined, rawData);
        res.json({ success: true, jobId, message: 'Raw print job queued successfully.' });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
app.get('/queue', (req, res) => {
    res.json(queue_1.printQueue.getQueue());
});
app.delete('/queue/:id', (req, res) => {
    const { id } = req.params;
    const removed = queue_1.printQueue.removeJob(id);
    res.json({ success: removed, message: removed ? 'Job removed' : 'Job not found' });
});
app.post('/cancel/:id', (req, res) => {
    const { id } = req.params;
    const removed = queue_1.printQueue.removeJob(id);
    res.json({ success: removed, message: removed ? 'Job cancelled' : 'Job not found' });
});
app.listen(Number(PORT), '127.0.0.1', () => {
    logger_1.logger.info(`Restaurant Print Agent running on http://127.0.0.1:${PORT}`);
});
