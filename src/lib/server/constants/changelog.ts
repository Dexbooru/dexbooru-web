import type { RateLimitRule } from '../middleware/rateLimit';

export const DEFAULT_CHANGELOG_YAML_PATH = './changelog.yaml';
export const DEFAULT_CHANGELOG_PAGE_LIMIT = 10;
export const MAX_CHANGELOG_PAGE_LIMIT = 50;

export const CHANGELOG_SEEN_RATE_LIMIT_KEY_PREFIX = 'changelog:seen';
export const CHANGELOG_SEEN_RATE_LIMIT_RULE: RateLimitRule = {
	max: 30,
	windowMs: 60_000,
};
