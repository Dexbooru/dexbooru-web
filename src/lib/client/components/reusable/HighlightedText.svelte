<script lang="ts">
	import { getQueryParts } from '#lib/client/helpers/search.ts';
	import { normalizeQuery } from '#lib/shared/helpers/search.ts';

	type Props = {
		query: string;
		fullText: string;
	};

	let { query, fullText }: Props = $props();

	let fullTextParts = $derived(getQueryParts(normalizeQuery(fullText), normalizeQuery(query)));
</script>

<p>
	{#each fullTextParts as { text, type }, i (i)}
		<span class={type === 'highlight' ? 'bg-yellow-400' : ''}>{text}</span>
	{/each}
</p>
