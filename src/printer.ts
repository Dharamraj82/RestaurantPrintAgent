import { execSync, execFile } from 'child_process';
import path from 'path';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';
import { ThermalPrinter, PrinterTypes, CharacterSet, BreakLine } from 'node-thermal-printer';
import { logger } from './logger';

export interface PrintCommand {
  type: string;
  value?: string;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
  size?: 'normal' | 'double';
  lines?: number;
  width?: number;
  left?: string;
  right?: string;
  data?: any;
}

export const getPrinters = (): string[] => {
  try {
    const cmd = 'powershell.exe -Command "Get-Printer | Select-Object Name | ConvertTo-Json"';
    const output = execSync(cmd, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    if (!output.trim()) return [];
    
    const parsed = JSON.parse(output);
    if (Array.isArray(parsed)) {
      return parsed.map((p: any) => p.Name);
    } else if (parsed && parsed.Name) {
      return [parsed.Name];
    }
    return [];
  } catch (err) {
    logger.error({ err }, 'Error listing printers using PowerShell');
    return [];
  }
};

const RAW_PRINT_EXE_VIRTUAL = path.join(__dirname, '..', 'src', 'RawPrint.exe');
const RAW_PRINT_EXE_REAL = path.join(os.tmpdir(), 'RestaurantRawPrint.exe');

const ensureRawPrintExe = () => {
  if (!fs.existsSync(RAW_PRINT_EXE_REAL)) {
    try {
      const data = fs.readFileSync(RAW_PRINT_EXE_VIRTUAL);
      fs.writeFileSync(RAW_PRINT_EXE_REAL, data);
    } catch (err) {
      logger.error('Failed to extract RawPrint.exe:', err);
    }
  }
};

export const executePrintJob = async (printerName: string, commands: PrintCommand[]): Promise<void> => {
  ensureRawPrintExe();
  return new Promise(async (resolve, reject) => {
    try {
      const tp = new ThermalPrinter({
        type: PrinterTypes.EPSON,
        interface: 'printer:' + printerName,
        driver: {}, // Dummy driver to bypass "No driver set" error since we only use getBuffer()
        characterSet: CharacterSet.PC852_LATIN2,
        removeSpecialCharacters: false,
        lineCharacter: "-",
        breakLine: BreakLine.WORD,
      });

      for (const cmd of commands) {
        switch (cmd.type) {
          case 'init':
            tp.clear();
            break;
          case 'align':
            if (cmd.align === 'center') tp.alignCenter();
            else if (cmd.align === 'right') tp.alignRight();
            else tp.alignLeft();
            break;
          case 'text':
            if (cmd.bold) tp.bold(true);
            if (cmd.size === 'double') {
              tp.setTextDoubleHeight();
              tp.setTextDoubleWidth();
            } else {
              tp.setTextNormal();
            }
            tp.println(cmd.value || '');
            if (cmd.bold) tp.bold(false);
            if (cmd.size === 'double') tp.setTextNormal();
            break;
          case 'flexRow':
            if (cmd.bold) tp.bold(true);
            tp.leftRight(cmd.left || '', cmd.right || '');
            if (cmd.bold) tp.bold(false);
            break;
          case 'separator':
            tp.drawLine();
            break;
          case 'boldSeparator':
            tp.print("================================================\n");
            break;
          case 'feed':
            tp.newLine();
            break;
          case 'cut':
            tp.cut();
            break;
          case 'qr':
            if (cmd.value) tp.printQR(cmd.value);
            break;
          case 'barcode':
            if (cmd.value) tp.printBarcode(cmd.value);
            break;
          case 'cashDrawer':
            tp.openCashDrawer();
            break;
          default:
            logger.warn(`Unknown print command type: ${cmd.type}`);
        }
      }

      const buffer = tp.getBuffer();
      await executeRawPrintJob(printerName, buffer);
      resolve();
    } catch (error) {
      logger.error({ err: error }, 'Failed to process print job:');
      reject(error);
    }
  });
};

export const executeRawPrintJob = async (printerName: string, rawData: Buffer | string): Promise<void> => {
  return new Promise((resolve, reject) => {
    const tempFile = path.join(os.tmpdir(), `printjob_${crypto.randomUUID()}.bin`);
    
    try {
      const data = typeof rawData === 'string' ? Buffer.from(rawData, 'base64') : rawData;
      fs.writeFileSync(tempFile, data);

      execFile(RAW_PRINT_EXE_REAL, [printerName, tempFile], { windowsHide: true }, (error, stdout, stderr) => {
        try { fs.unlinkSync(tempFile); } catch (e) {}

        if (error) {
          logger.error(`RawPrint.exe error: ${stderr || stdout || error.message}`);
          reject(new Error(`RawPrint.exe failed: ${stderr || stdout || error.message}`));
        } else {
          logger.info(`Print job sent successfully to ${printerName}`);
          resolve();
        }
      });
    } catch (err) {
      try { fs.unlinkSync(tempFile); } catch (e) {}
      reject(err);
    }
  });
};
