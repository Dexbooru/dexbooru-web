import { SESSION_ID_KEY } from '#lib/shared/constants/session.ts';

export const DEFAULT_LOG_LEVEL = 'info';

export const LOG_MAX_DEPTH = 8;
export const LOG_REDACTED_PLACEHOLDER = '[REDACTED]';
export const LOG_CIRCULAR_PLACEHOLDER = '[Circular]';
export const LOG_TRUNCATED_PLACEHOLDER = '[Truncated]';

export const REQUEST_ID_HEADER = 'X-Request-Id';

export const LOG_REDACT_SENSITIVE_KEYS = [
	'password',
	'confirmedPassword',
	'oldPassword',
	'newPassword',
	'confirmedNewPassword',
	'otpCode',
	'email',
	'token',
	'tokenId',
	'refreshToken',
	'accessToken',
	'authorization',
	'cookie',
	'secret',
	'clientSecret',
	'recoveryId',
	'passwordRecoveryAttemptId',
	'challengeId',
	'totpChallengeId',
	'apiKey',
	SESSION_ID_KEY,
] as const;

export const LOG_REDACT_SENSITIVE_KEY_SET = new Set(
	LOG_REDACT_SENSITIVE_KEYS.map((key) => key.toLowerCase()),
);

export const LOG_JWT_PREFIX = 'eyJ';
export const LOG_JWT_SEGMENT_COUNT = 3;
export const LOG_DOTTED_TEXT_REGEX = /[\w-]+(?:\.[\w-]+)*/g;
export const LOG_SENSITIVE_QUERY_PARAM_REGEX = new RegExp(
	`([?&](?:${[...LOG_REDACT_SENSITIVE_KEYS, 'code', 'state'].join('|')})=)[^&#\\s"']+`,
	'gi',
);

// Allowlist: query strings can carry OAuth codes, session tokens and search text.
export const LOG_SAFE_QUERY_PARAMS = [
	'pageNumber',
	'page',
	'limit',
	'orderBy',
	'ascending',
	'category',
] as const;
