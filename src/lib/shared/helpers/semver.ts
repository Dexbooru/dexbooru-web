export const SEMVER_REGEX =
	/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?$/;

export type TSemverBump = 'major' | 'minor' | 'patch';

export type TParsedSemver = {
	major: bigint;
	minor: bigint;
	patch: bigint;
	prerelease: string[];
};

const NUMERIC_IDENTIFIER_REGEX = /^(0|[1-9]\d*)$/;

export const parseSemver = (version: string): TParsedSemver | null => {
	const match = SEMVER_REGEX.exec(version.trim());
	if (!match || !match[1] || !match[2] || !match[3]) return null;

	return {
		major: BigInt(match[1]),
		minor: BigInt(match[2]),
		patch: BigInt(match[3]),
		prerelease: match[4] ? match[4].split('.') : [],
	};
};

export const isValidSemver = (version: string): boolean => parseSemver(version) !== null;

const comparePrereleaseIdentifiers = (a: string, b: string): number => {
	const aIsNumeric = NUMERIC_IDENTIFIER_REGEX.test(a);
	const bIsNumeric = NUMERIC_IDENTIFIER_REGEX.test(b);

	if (aIsNumeric && bIsNumeric) {
		const aVal = BigInt(a);
		const bVal = BigInt(b);
		return aVal === bVal ? 0 : aVal > bVal ? 1 : -1;
	}
	if (aIsNumeric) return -1;
	if (bIsNumeric) return 1;
	if (a === b) return 0;
	return a < b ? -1 : 1;
};

export const compareSemver = (a: string, b: string): number => {
	const parsedA = parseSemver(a);
	const parsedB = parseSemver(b);
	if (!parsedA) throw new Error(`Invalid SemVer string: "${a}"`);
	if (!parsedB) throw new Error(`Invalid SemVer string: "${b}"`);

	for (const key of ['major', 'minor', 'patch'] as const) {
		if (parsedA[key] !== parsedB[key]) {
			return parsedA[key] > parsedB[key] ? 1 : -1;
		}
	}

	const aPre = parsedA.prerelease;
	const bPre = parsedB.prerelease;

	if (aPre.length === 0 && bPre.length === 0) return 0;
	if (aPre.length === 0) return 1;
	if (bPre.length === 0) return -1;

	const minLen = Math.min(aPre.length, bPre.length);
	for (let i = 0; i < minLen; i++) {
		const aPart = aPre[i];
		const bPart = bPre[i];
		if (aPart === undefined || bPart === undefined) break;
		const cmp = comparePrereleaseIdentifiers(aPart, bPart);
		if (cmp !== 0) return cmp;
	}

	if (aPre.length === bPre.length) return 0;
	return aPre.length > bPre.length ? 1 : -1;
};

export const bumpSemver = (version: string, bump: TSemverBump): string => {
	const parsed = parseSemver(version);
	if (!parsed) {
		throw new Error(`Invalid SemVer string: "${version}"`);
	}

	if (bump === 'major') {
		return `${parsed.major + 1n}.0.0`;
	}
	if (bump === 'minor') {
		return `${parsed.major}.${parsed.minor + 1n}.0`;
	}
	return `${parsed.major}.${parsed.minor}.${parsed.patch + 1n}`;
};
