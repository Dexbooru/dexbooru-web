import winston from 'winston';
import { redaction, redactText } from './redaction';
import { getLogContext } from './requestContext';

// Well-known winston symbols (from `triple-beam`, which is not a direct dependency).
const LEVEL = Symbol.for('level');
const SPLAT = Symbol.for('splat');

const buildMessageAndMeta = (info: winston.Logform.TransformableInfo) => {
	if (info instanceof Error) {
		return { message: info.message, meta: { error: info } };
	}

	const { message, ...meta } = info;
	const [firstArgument] = (info[SPLAT] as unknown[] | undefined) ?? [];
	if (firstArgument instanceof Error) {
		// Winston merges an error argument into the entry and appends its message to ours.
		const suffix = ` ${firstArgument.message}`;
		const text = String(message);
		return {
			message:
				firstArgument.message && text.endsWith(suffix) ? text.slice(0, -suffix.length) : text,
			meta: { error: firstArgument },
		};
	}

	return { message, meta };
};

const formatMessage = (message: unknown) => {
	if (typeof message === 'string') return redactText(message);
	const sanitized = redaction(message);
	return typeof sanitized === 'object' ? JSON.stringify(sanitized) : String(sanitized);
};

export const normalizeEntry = winston.format((info) => {
	const base = {
		level: info.level,
		[LEVEL]: info[LEVEL],
		timestamp: new Date().toISOString(),
	};
	const request = getLogContext();

	try {
		const { message, meta } = buildMessageAndMeta(info);
		return {
			...(redaction(meta) as Record<string, unknown>),
			...base,
			message: formatMessage(message),
			...(request ? { request: { ...request } } : {}),
		};
	} catch {
		// A log call must never throw into the request that made it.
		return { ...base, message: '[Unserializable log entry]', ...(request ? { request } : {}) };
	}
});

export const jsonFormat = winston.format.combine(normalizeEntry(), winston.format.json());

export const prettyFormat = winston.format.combine(
	normalizeEntry(),
	winston.format.colorize(),
	winston.format.printf(({ timestamp, level, message, error, ...meta }) => {
		const { stack, ...errorDetails } = (error ?? {}) as { stack?: string };
		const details = stack ? { ...meta, error: errorDetails } : error ? { ...meta, error } : meta;
		const suffix = Object.keys(details).length > 0 ? ` ${JSON.stringify(details)}` : '';

		return `${timestamp} ${level}: ${message}${suffix}${stack ? `\n${stack}` : ''}`;
	}),
);
