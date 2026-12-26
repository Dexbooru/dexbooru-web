import type { TApplicationConfigurationKey } from './types';

type TNumericLimit = { minimum: number; maximum?: number; integer?: boolean };

export const MEDIA_CONFIGURATION_LIMITS = {
	imageCompressionQuality: { minimum: 1, maximum: 100, integer: true },
	maximumVideoUploadSizeMb: { minimum: 0.1 },
	maximumVideoDurationSeconds: { minimum: 1, integer: true },
	videoCompressionQuality: { minimum: 1, maximum: 100, integer: true },
} as const satisfies Partial<Record<TApplicationConfigurationKey, TNumericLimit>>;

export const getMediaConfigurationError = (
	key: TApplicationConfigurationKey,
	value: number,
): string | null => {
	const limits: Partial<Record<TApplicationConfigurationKey, TNumericLimit>> =
		MEDIA_CONFIGURATION_LIMITS;
	const limit = limits[key];
	if (!limit) return null;
	if (!Number.isFinite(value)) return 'must be a finite number';
	if (limit.integer && !Number.isInteger(value)) return 'must be a whole number';
	if (value < limit.minimum) return `must be greater than or equal to ${limit.minimum}`;
	if (limit.maximum !== undefined && value > limit.maximum) {
		return `must be less than or equal to ${limit.maximum}`;
	}
	return null;
};
