/**
 * 日志服务 (Winston)
 * 统一的日志记录，支持文件轮转和控制台输出
 */

const path = require('path');
const fs = require('fs');

// 确保日志目录存在
const logsDir = path.join(__dirname, '..', 'logs');
if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
}

// 日志级别配色
const colors = {
    error: '\x1b[31m',   // 红色
    warn: '\x1b[33m',    // 黄色
    info: '\x1b[36m',    // 青色
    debug: '\x1b[90m',   // 灰色
    reset: '\x1b[0m'
};

// 格式化时间
function getTimestamp() {
    return new Date().toISOString().replace('T', ' ').substring(0, 19);
}

// 格式化日志消息
function formatMessage(level, message, meta = {}) {
    const timestamp = getTimestamp();
    const metaStr = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
    return `[${timestamp}] [${level.toUpperCase()}] ${message}${metaStr}`;
}

// 写入日志文件
function writeToFile(level, message) {
    const date = new Date().toISOString().split('T')[0];
    const filename = level === 'error' ? `error-${date}.log` : `combined-${date}.log`;
    const filepath = path.join(logsDir, filename);

    fs.appendFileSync(filepath, message + '\n');
}

// 日志类
class Logger {
    constructor(module = 'App') {
        this.module = module;
    }

    _log(level, message, meta = {}) {
        const formattedMessage = formatMessage(level, `[${this.module}] ${message}`, meta);

        // 控制台输出（带颜色）
        const color = colors[level] || colors.reset;
        console.log(`${color}${formattedMessage}${colors.reset}`);

        // 写入文件
        writeToFile(level, formattedMessage);

        // 错误级别额外写入 error 日志
        if (level === 'error') {
            writeToFile('error', formattedMessage);
        }
    }

    error(message, meta = {}) {
        this._log('error', message, meta);
    }

    warn(message, meta = {}) {
        this._log('warn', message, meta);
    }

    info(message, meta = {}) {
        this._log('info', message, meta);
    }

    debug(message, meta = {}) {
        if (process.env.NODE_ENV !== 'production') {
            this._log('debug', message, meta);
        }
    }

    // 请求日志中间件
    static requestMiddleware() {
        const logger = new Logger('HTTP');
        return (req, res, next) => {
            const start = Date.now();

            res.on('finish', () => {
                const duration = Date.now() - start;
                const status = res.statusCode;
                const level = status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info';

                logger._log(level, `${req.method} ${req.originalUrl}`, {
                    status,
                    duration: `${duration}ms`,
                    ip: req.ip
                });
            });

            next();
        };
    }
}

// 创建默认日志实例
const defaultLogger = new Logger('App');

module.exports = {
    Logger,
    logger: defaultLogger,
    createLogger: (module) => new Logger(module),
    requestMiddleware: Logger.requestMiddleware
};
