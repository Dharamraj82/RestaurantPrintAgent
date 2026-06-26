"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.printQueue = void 0;
const printer_1 = require("./printer");
const logger_1 = require("./logger");
const crypto_1 = __importDefault(require("crypto"));
class QueueManager {
    constructor() {
        this.queue = [];
        this.isProcessing = false;
    }
    addJob(printer, commands, raw, maxAttempts = 3) {
        const job = {
            id: crypto_1.default.randomUUID(),
            printer,
            commands,
            raw,
            status: 'pending',
            attempts: 0,
            maxAttempts,
            createdAt: new Date(),
        };
        this.queue.push(job);
        logger_1.logger.info(`Job ${job.id} added to queue for printer ${printer}`);
        this.processQueue();
        return job.id;
    }
    getQueue() {
        return this.queue;
    }
    removeJob(id) {
        const initialLength = this.queue.length;
        this.queue = this.queue.filter(j => j.id !== id);
        return this.queue.length < initialLength;
    }
    processQueue() {
        return __awaiter(this, void 0, void 0, function* () {
            if (this.isProcessing)
                return;
            this.isProcessing = true;
            while (this.queue.some(j => j.status === 'pending')) {
                const job = this.queue.find(j => j.status === 'pending');
                if (!job)
                    break;
                job.status = 'processing';
                job.attempts++;
                try {
                    if (job.commands) {
                        yield (0, printer_1.executePrintJob)(job.printer, job.commands);
                    }
                    else if (job.raw) {
                        yield (0, printer_1.executeRawPrintJob)(job.printer, job.raw);
                    }
                    job.status = 'completed';
                    logger_1.logger.info(`Job ${job.id} completed successfully.`);
                    // Remove completed jobs to prevent memory leak
                    setTimeout(() => this.removeJob(job.id), 1000 * 60 * 5); // remove after 5 minutes
                }
                catch (err) {
                    job.error = err.message || 'Unknown error';
                    if (job.attempts >= job.maxAttempts) {
                        job.status = 'failed';
                        logger_1.logger.error({ err }, `Job ${job.id} failed after ${job.attempts} attempts: ${job.error}`);
                    }
                    else {
                        job.status = 'pending';
                        logger_1.logger.warn(`Job ${job.id} failed attempt ${job.attempts}. Retrying in 2 seconds...`);
                        yield new Promise(res => setTimeout(res, 2000));
                    }
                }
            }
            this.isProcessing = false;
        });
    }
}
exports.printQueue = new QueueManager();
