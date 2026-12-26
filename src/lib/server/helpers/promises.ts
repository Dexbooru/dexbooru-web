export const settleAll = async <T>(promises: Promise<T>[]): Promise<T[]> => {
	await Promise.allSettled(promises);
	return await Promise.all(promises);
};
