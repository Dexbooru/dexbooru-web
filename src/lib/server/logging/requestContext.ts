import { AsyncLocalStorage } from 'node:async_hooks';

export type TLogContext = {
	id: string;
	method?: string;
	route?: string;
	userId?: string;
};

const logContextStorage = new AsyncLocalStorage<TLogContext>();

export const getLogContext = () => logContextStorage.getStore();

export const runWithLogContext = <T>(context: TLogContext, callback: () => T): T =>
	logContextStorage.run(context, callback);

// Long-lived resources (subscriptions, consumers, workers) created lazily during a request
// would otherwise attribute all of their later logs to that request.
export const runOutsideLogContext = <T>(callback: () => T): T => logContextStorage.exit(callback);
