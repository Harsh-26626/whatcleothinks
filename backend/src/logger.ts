import pino from 'pino';

const isTest = process.env.NODE_ENV === 'test';
const isProduction = process.env.NODE_ENV === 'production';
const isDebug = process.env.NODE_ENV === 'debug';

function canUsePretty(): boolean {
  try {
    require.resolve('pino-pretty');
    return true;
  } catch {
    return false;
  }
}

const usePretty = isDebug && canUsePretty();

/**
 * Shared Pino logger instance for the backend API.
 *
 * Privacy guardrails (PROJECT.md section 2):
 * - Chat text, raw transcripts, prompts, request bodies, passwords, and tokens
 *   are never meant to be logged and are redacted defensively here.
 * - Log only IDs, counts, stage names, durations, and safe operational metadata.
 */
export const logger = pino({
  level: process.env.LOG_LEVEL || (isTest ? 'silent' : isProduction ? 'info' : 'debug'),
  base: {
    service: 'whatcleothinks-api',
    env: process.env.NODE_ENV || 'development',
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  ...(usePretty
    ? {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:HH:MM:ss.l',
            ignore: 'pid,hostname,service,env',
          },
        },
      }
    : {
        formatters: {
          level(label) {
            return { level: label };
          },
        },
      }),
  serializers: {
    err: pino.stdSerializers.err,
  },
  redact: {
    paths: [
      // Auth & secrets
      'password',
      'passwordHash',
      'token',
      'authorization',
      'cookie',
      'jwt',
      'secret',
      'apiKey',
      '*.password',
      '*.passwordHash',
      '*.token',
      '*.authorization',
      '*.cookie',
      '*.jwt',
      '*.secret',
      '*.apiKey',
      'req.headers.authorization',
      'req.headers.cookie',
      // HTTP bodies & private chat data
      'req.body',
      'rawText',
      'rawContent',
      'chatText',
      'messages',
      'parsedMessages',
      'transcript',
      'prompt',
      'userNote',
      'quotes',
      '*.rawText',
      '*.rawContent',
      '*.chatText',
      '*.messages',
      '*.parsedMessages',
      '*.transcript',
      '*.prompt',
      '*.userNote',
      '*.quotes',
    ],
    censor: '[REDACTED]',
  },
});

export function createChildLogger(bindings: Record<string, unknown>) {
  return logger.child(bindings);
}

export default logger;
