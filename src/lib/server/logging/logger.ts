import winston from 'winston';
import { DEFAULT_LOG_LEVEL } from '../constants/logging';
import { jsonFormat, prettyFormat } from './formatters';

export const resolveLogLevel = (level: string | undefined) => {
	const normalizedLevel = level?.trim().toLowerCase() ?? '';
	return Object.hasOwn(winston.config.npm.levels, normalizedLevel)
		? normalizedLevel
		: DEFAULT_LOG_LEVEL;
};

const logger = winston.createLogger({
	level: resolveLogLevel(process.env.LOG_LEVEL),
	format: process.env.NODE_ENV === 'production' ? jsonFormat : prettyFormat,
	transports: [new winston.transports.Console()],
});

export default logger;
