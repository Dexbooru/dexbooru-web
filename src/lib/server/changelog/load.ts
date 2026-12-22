import type { TChangelogDocument } from '#lib/shared/types/changelog.ts';
import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { parse } from 'yaml';
import { DEFAULT_CHANGELOG_YAML_PATH } from '../constants/changelog';
import { parseChangelogDocument } from './schema';

let cachedDocument: TChangelogDocument | null = null;
let cachedResolvedPath: string | null = null;

export const resolveChangelogYamlPath = (overridePath?: string): string => {
	const configuredPath = overridePath ?? process.env.CHANGELOG_YAML_PATH?.trim();
	const candidate =
		configuredPath && configuredPath.length > 0 ? configuredPath : DEFAULT_CHANGELOG_YAML_PATH;
	return path.isAbsolute(candidate) ? candidate : path.resolve(process.cwd(), candidate);
};

export const loadChangelogDocument = (overridePath?: string): TChangelogDocument => {
	const resolvedPath = resolveChangelogYamlPath(overridePath);
	if (cachedDocument && cachedResolvedPath === resolvedPath) {
		return cachedDocument;
	}

	if (!existsSync(resolvedPath)) {
		throw new Error(`Changelog file not found at ${resolvedPath}.`);
	}

	const rawYaml = readFileSync(resolvedPath, 'utf8');
	const parsedYaml = parse(rawYaml) as unknown;
	const document = parseChangelogDocument(parsedYaml);

	cachedDocument = document;
	cachedResolvedPath = resolvedPath;
	return document;
};

export const getLatestReleaseVersion = (document: TChangelogDocument): string => {
	const latest = document.releases[0];
	if (!latest) {
		throw new Error('Changelog document contains no releases.');
	}
	return latest.version;
};

export const getCurrentAppVersion = (overridePath?: string): string => {
	return getLatestReleaseVersion(loadChangelogDocument(overridePath));
};

export const assertChangelogReady = (overridePath?: string): void => {
	loadChangelogDocument(overridePath);
};

export const clearChangelogCache = (): void => {
	cachedDocument = null;
	cachedResolvedPath = null;
};
