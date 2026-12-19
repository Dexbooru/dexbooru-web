import type { TApplicationConfigurationKey } from '$lib/shared/applicationConfiguration';

export type TField = {
	key: TApplicationConfigurationKey;
	label: string;
	step?: number;
	inputType?: 'number' | 'boolean';
	description?: string;
};

export type TSection = {
	name: string;
	tabLabel?: string;
	fields: TField[];
};
