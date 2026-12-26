import {
	LOG_CIRCULAR_PLACEHOLDER,
	LOG_DOTTED_TEXT_REGEX,
	LOG_JWT_PREFIX,
	LOG_JWT_SEGMENT_COUNT,
	LOG_MAX_DEPTH,
	LOG_REDACTED_PLACEHOLDER,
	LOG_REDACT_SENSITIVE_KEY_SET,
	LOG_SENSITIVE_QUERY_PARAM_REGEX,
	LOG_TRUNCATED_PLACEHOLDER,
} from '../constants/logging';

const isSensitiveKey = (key: string) => LOG_REDACT_SENSITIVE_KEY_SET.has(key.toLowerCase());

const hasToJson = (value: object): value is { toJSON: () => unknown } =>
	typeof (value as { toJSON?: unknown }).toJSON === 'function';

// A single JWT regex backtracks quadratically on repeated prefixes, and this runs on
// unauthenticated input, so each segment is scanned once instead.
const redactJwts = (dottedText: string) => {
	if (!dottedText.includes(LOG_JWT_PREFIX)) return dottedText;

	const segments = dottedText.split('.');
	const result: string[] = [];
	for (let index = 0; index < segments.length; index++) {
		const segment = segments[index] ?? '';
		const prefixIndex = segment.indexOf(LOG_JWT_PREFIX);
		const isJwt = prefixIndex >= 0 && index + LOG_JWT_SEGMENT_COUNT <= segments.length;
		if (!isJwt) {
			result.push(segment);
			continue;
		}
		result.push(segment.slice(0, prefixIndex) + LOG_REDACTED_PLACEHOLDER);
		index += LOG_JWT_SEGMENT_COUNT - 1;
	}
	return result.join('.');
};

export const redactText = (text: string) =>
	text
		.replace(LOG_DOTTED_TEXT_REGEX, redactJwts)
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
