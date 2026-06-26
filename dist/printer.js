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
exports.executeRawPrintJob = exports.executePrintJob = exports.getPrinters = void 0;
const child_process_1 = require("child_process");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const os_1 = __importDefault(require("os"));
const crypto_1 = __importDefault(require("crypto"));
const node_thermal_printer_1 = require("node-thermal-printer");
const logger_1 = require("./logger");
const getPrinters = () => {
    try {
        const cmd = 'powershell.exe -Command "Get-Printer | Select-Object Name | ConvertTo-Json"';
        const output = (0, child_process_1.execSync)(cmd, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
        if (!output.trim())
            return [];
        const parsed = JSON.parse(output);
        if (Array.isArray(parsed)) {
            return parsed.map((p) => p.Name);
        }
        else if (parsed && parsed.Name) {
            return [parsed.Name];
        }
        return [];
    }
    catch (err) {
        logger_1.logger.error({ err }, 'Error listing printers using PowerShell');
        return [];
    }
};
exports.getPrinters = getPrinters;
const RAW_PRINT_EXE_VIRTUAL = path_1.default.join(__dirname, '..', 'src', 'RawPrint.exe');
const RAW_PRINT_EXE_REAL = path_1.default.join(os_1.default.tmpdir(), 'RestaurantRawPrint.exe');
const ensureRawPrintExe = () => {
    if (!fs_1.default.existsSync(RAW_PRINT_EXE_REAL)) {
        try {
            const data = fs_1.default.readFileSync(RAW_PRINT_EXE_VIRTUAL);
            fs_1.default.writeFileSync(RAW_PRINT_EXE_REAL, data);
        }
        catch (err) {
            logger_1.logger.error('Failed to extract RawPrint.exe:', err);
        }
    }
};
const executePrintJob = (printerName, commands) => __awaiter(void 0, void 0, void 0, function* () {
    ensureRawPrintExe();
    return new Promise((resolve, reject) => __awaiter(void 0, void 0, void 0, function* () {
        try {
            const tp = new node_thermal_printer_1.ThermalPrinter({
                type: node_thermal_printer_1.PrinterTypes.EPSON,
                interface: 'printer:' + printerName,
                driver: {}, // Dummy driver to bypass "No driver set" error since we only use getBuffer()
                characterSet: node_thermal_printer_1.CharacterSet.PC852_LATIN2,
                removeSpecialCharacters: false,
                lineCharacter: "-",
                breakLine: node_thermal_printer_1.BreakLine.WORD,
            });
            for (const cmd of commands) {
                switch (cmd.type) {
                    case 'init':
                        tp.clear();
                        break;
                    case 'align':
                        if (cmd.align === 'center')
                            tp.alignCenter();
                        else if (cmd.align === 'right')
                            tp.alignRight();
                        else
                            tp.alignLeft();
                        break;
                    case 'text':
                        if (cmd.bold)
                            tp.bold(true);
                        if (cmd.size === 'double') {
                            tp.setTextDoubleHeight();
                            tp.setTextDoubleWidth();
                        }
                        else {
                            tp.setTextNormal();
                        }
                        tp.println(cmd.value || '');
                        if (cmd.bold)
                            tp.bold(false);
                        if (cmd.size === 'double')
                            tp.setTextNormal();
                        break;
                    case 'flexRow':
                        if (cmd.bold)
                            tp.bold(true);
                        tp.leftRight(cmd.left || '', cmd.right || '');
                        if (cmd.bold)
                            tp.bold(false);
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
                        if (cmd.value)
                            tp.printQR(cmd.value);
                        break;
                    case 'barcode':
                        if (cmd.value)
                            tp.printBarcode(cmd.value);
                        break;
                    case 'cashDrawer':
                        tp.openCashDrawer();
                        break;
                    default:
                        logger_1.logger.warn(`Unknown print command type: ${cmd.type}`);
                }
            }
            const buffer = tp.getBuffer();
            yield (0, exports.executeRawPrintJob)(printerName, buffer);
            resolve();
        }
        catch (error) {
            logger_1.logger.error({ err: error }, 'Failed to process print job:');
            reject(error);
        }
    }));
});
exports.executePrintJob = executePrintJob;
const executeRawPrintJob = (printerName, rawData) => __awaiter(void 0, void 0, void 0, function* () {
    return new Promise((resolve, reject) => {
        const tempFile = path_1.default.join(os_1.default.tmpdir(), `printjob_${crypto_1.default.randomUUID()}.bin`);
        try {
            const data = typeof rawData === 'string' ? Buffer.from(rawData, 'base64') : rawData;
            fs_1.default.writeFileSync(tempFile, data);
            (0, child_process_1.execFile)(RAW_PRINT_EXE_REAL, [printerName, tempFile], { windowsHide: true }, (error, stdout, stderr) => {
                try {
                    fs_1.default.unlinkSync(tempFile);
                }
                catch (e) { }
                if (error) {
                    logger_1.logger.error(`RawPrint.exe error: ${stderr || stdout || error.message}`);
                    reject(new Error(`RawPrint.exe failed: ${stderr || stdout || error.message}`));
                }
                else {
                    logger_1.logger.info(`Print job sent successfully to ${printerName}`);
                    resolve();
                }
            });
        }
        catch (err) {
            try {
                fs_1.default.unlinkSync(tempFile);
            }
            catch (e) { }
            reject(err);
        }
    });
});
exports.executeRawPrintJob = executeRawPrintJob;
