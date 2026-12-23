export const readPayloadId = (payload: object) => {
	const id = Reflect.get(payload, 'id');
	if (typeof id !== 'string') {
		throw new Error('Prisma payload is missing a string id');
	}
	return id;
};

export const indexPayloadsById = <T extends object>(payloads: T[]) => {
	return new Map(payloads.map((payload) => [readPayloadId(payload), payload]));
};
