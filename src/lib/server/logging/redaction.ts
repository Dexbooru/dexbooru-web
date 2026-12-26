import {
	LOG_CIRCULAR_PLACEHOLDER,
	LOG_JWT_REGEX,
	LOG_MAX_DEPTH,
	LOG_REDACTED_PLACEHOLDER,
	LOG_REDACT_SENSITIVE_KEY_SET,
	LOG_SENSITIVE_QUERY_PARAM_REGEX,
	LOG_TRUNCATED_PLACEHOLDER,
} from '../constants/logging';

const isSensitiveKey = (key: string) => LOG_REDACT_SENSITIVE_KEY_SET.has(key.toLowerCase());

const hasToJson = (value: object): value is { toJSON: () => unknown } =>
	typeof (value as { toJSON?: unknown }).toJSON === 'function';

export const redactText = (text: string) =>
	text
		.replace(LOG_JWT_REGEX, LOG_REDACTED_PLACEHOLDER)
		.replace(LOG_SENSITIVE_QUERY_PARAM_REGEX, `$1${LOG_REDACTED_PLACEHOLDER}`);

const sanitizeEntries = (entries: [string, unknown][], ancestors: object[]) => {
	const result: Record<string, unknown> = {};
	for (const [key, value] of entries) {
		result[key] = isSensitiveKey(key) ? LOG_REDACTED_PLACEHOLDER : sanitize(value, ancestors);
	}
	return result;
};

const sanitizeError = (error: Error, ancestors: object[]) => {
	const ownEntries = Object.entries(error).filter(
		// Winston writes `level` onto errors that are passed as the log message.
		([key]) => !['level', 'name', 'message', 'stack', 'cause'].includes(key),
	);

	return {
		name: error.name,
		message: redactText(String(error.message)),
		...(error.stack ? { stack: redactText(String(error.stack)) } : {}),
		...sanitizeEntries(ownEntries, ancestors),
		...(error.cause === undefined ? {} : { cause: sanitize(error.cause, ancestors) }),
	};
};

const sanitize = (value: unknown, parents: object[]): unknown => {
	if (typeof value === 'string') return redactText(value);
	if (typeof value === 'bigint') return value.toString();
	if (value === null || typeof value !== 'object') return value;

	if (parents.includes(value)) return LOG_CIRCULAR_PLACEHOLDER;
	if (parents.length >= LOG_MAX_DEPTH) return LOG_TRUNCATED_PLACEHOLDER;
	const ancestors = [...parents, value];

	if (value instanceof Error) return sanitizeError(value, ancestors);
	if (Array.isArray(value)) return value.map((item) => sanitize(item, ancestors));
	if (value instanceof File) return `[File:${value.name || 'unnamed'}]`;
	if (ArrayBuffer.isView(value)) return `[Binary:${value.byteLength} bytes]`;
	if (hasToJson(value)) return sanitize(value.toJSON(), ancestors);

	return sanitizeEntries(Object.entries(value), ancestors);
};

export const redaction = (data: unknown): unknown => sanitize(data, []);
