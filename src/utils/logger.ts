import pino from 'pino';

const LOG_LEVEL = process.env['LOG_LEVEL'] || 'info';

const transport = pino.transport({
  target: 'pino-pretty',
  options: {
    colorize: true,
    translateTime: 'SYS:yyyy-mm-dd HH:MM:ss',
    ignore: 'pid,hostname',
  },
});

const rootLogger = pino({ level: LOG_LEVEL }, transport);

/**
 * Creates a child logger with a component name for structured log output.
 */
export function createLogger(component: string) {
  return rootLogger.child({ component });
}
