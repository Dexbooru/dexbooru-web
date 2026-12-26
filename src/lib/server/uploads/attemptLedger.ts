import { UPLOAD_ATTEMPT_KEY_PREFIX, UPLOAD_ATTEMPT_TTL_SECONDS } from '../constants/upload';
import redis from '../db/redis';
import type { TMediaUploadResult } from '../types/upload';

const EXPIRED = 'expired';

const getAttemptKey = (attemptId: string) => `${UPLOAD_ATTEMPT_KEY_PREFIX}:${attemptId}`;

const claimAttempt = async (attemptId: string, value: string): Promise<boolean> => {
	const reply = await redis.set(getAttemptKey(attemptId), value, {
		NX: true,
		EX: UPLOAD_ATTEMPT_TTL_SECONDS,
	});
	return reply !== null;
};

export const claimUploadResult = async (
	attemptId: string,
	result: TMediaUploadResult,
): Promise<boolean> => await claimAttempt(attemptId, JSON.stringify(result));

export const expireUploadAttempt = async (
	attemptId: string,
): Promise<TMediaUploadResult | null> => {
	if (await claimAttempt(attemptId, EXPIRED)) return null;
	const value = await redis.get(getAttemptKey(attemptId));
	return value && value !== EXPIRED ? (JSON.parse(value) as TMediaUploadResult) : null;
};

export const isUploadAttemptExpired = async (attemptId: string): Promise<boolean> =>
	(await redis.get(getAttemptKey(attemptId))) === EXPIRED;
