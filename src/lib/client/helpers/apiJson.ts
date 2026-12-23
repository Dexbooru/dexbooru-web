import { reviveJsonDates } from '#lib/shared/helpers/dates.ts';
import type { JsonSerialized } from '#lib/shared/types/json.ts';

export const readApiJson = async <T>(response: Response): Promise<T> => {
	const body = (await response.json()) as JsonSerialized<T>;
	return reviveJsonDates<T>(body);
};
