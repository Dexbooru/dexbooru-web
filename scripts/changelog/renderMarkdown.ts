import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'yaml';
import {
	renderChangelogMarkdown,
	renderReleaseMarkdown,
} from '../../src/lib/server/changelog/renderMarkdown';
import { parseChangelogDocument } from '../../src/lib/server/changelog/schema';

const ROOT_DIR = process.cwd();
const CHANGELOG_YAML_PATH = path.resolve(ROOT_DIR, 'changelog.yaml');
const CHANGELOG_MD_PATH = path.resolve(ROOT_DIR, 'CHANGELOG.md');

const main = async () => {
	const rawYaml = await readFile(CHANGELOG_YAML_PATH, 'utf8');
	const document = parseChangelogDocument(parse(rawYaml));

	const versionArg = process.argv.find((arg) => arg.startsWith('--version='));
	if (versionArg) {
		const requestedVersion = versionArg.slice('--version='.length).replace(/^v/, '').trim();
		const release = document.releases.find((item) => item.version === requestedVersion);
		if (!release) {
			throw new Error(`Release "${requestedVersion}" not found in changelog.yaml.`);
		}
		process.stdout.write(`${renderReleaseMarkdown(release, document.repositoryUrl)}\n`);
		return;
	}

	const markdown = renderChangelogMarkdown(document);
	await writeFile(CHANGELOG_MD_PATH, markdown, 'utf8');
	process.stdout.write(`Rendered ${CHANGELOG_MD_PATH} from ${CHANGELOG_YAML_PATH}.\n`);
};

main().catch((error) => {
	process.stderr.write(`${(error as Error).message}\n`);
	process.exit(1);
});
