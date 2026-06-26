import { executePrintJob, executeRawPrintJob, PrintCommand } from './printer';
import { logger } from './logger';
import crypto from 'crypto';

export interface PrintJob {
  id: string;
  printer: string;
  commands?: PrintCommand[];
  raw?: string | Buffer;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  attempts: number;
  maxAttempts: number;
  createdAt: Date;
  error?: string;
}

class QueueManager {
  private queue: PrintJob[] = [];
  private isProcessing = false;

  public addJob(printer: string, commands?: PrintCommand[], raw?: string | Buffer, maxAttempts = 3): string {
    const job: PrintJob = {
      id: crypto.randomUUID(),
      printer,
      commands,
      raw,
      status: 'pending',
      attempts: 0,
      maxAttempts,
      createdAt: new Date(),
    };
    this.queue.push(job);
    logger.info(`Job ${job.id} added to queue for printer ${printer}`);
    this.processQueue();
    return job.id;
  }

  public getQueue(): PrintJob[] {
    return this.queue;
  }

  public removeJob(id: string): boolean {
    const initialLength = this.queue.length;
    this.queue = this.queue.filter(j => j.id !== id);
    return this.queue.length < initialLength;
  }

  private async processQueue() {
    if (this.isProcessing) return;
    this.isProcessing = true;

    while (this.queue.some(j => j.status === 'pending')) {
      const job = this.queue.find(j => j.status === 'pending');
      if (!job) break;

      job.status = 'processing';
      job.attempts++;

      try {
        if (job.commands) {
          await executePrintJob(job.printer, job.commands);
        } else if (job.raw) {
          await executeRawPrintJob(job.printer, job.raw);
        }
        job.status = 'completed';
        logger.info(`Job ${job.id} completed successfully.`);
        
        // Remove completed jobs to prevent memory leak
        setTimeout(() => this.removeJob(job.id), 1000 * 60 * 5); // remove after 5 minutes
      } catch (err: any) {
        job.error = err.message || 'Unknown error';
        if (job.attempts >= job.maxAttempts) {
          job.status = 'failed';
          logger.error({ err }, `Job ${job.id} failed after ${job.attempts} attempts: ${job.error}`);
        } else {
          job.status = 'pending';
          logger.warn(`Job ${job.id} failed attempt ${job.attempts}. Retrying in 2 seconds...`);
          await new Promise(res => setTimeout(res, 2000));
        }
      }
    }

    this.isProcessing = false;
  }
}

export const printQueue = new QueueManager();
