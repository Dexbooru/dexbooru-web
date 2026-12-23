export type JsonSerialized<T> = T extends Date
	? string
	: T extends Array<infer U>
		? JsonSerialized<U>[]
		: T extends object
			? { [K in keyof T]: JsonSerialized<T[K]> }
			: T;
