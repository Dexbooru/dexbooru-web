<script lang="ts">
	import ModerationTabs from '#lib/client/components/moderation/ModerationTabs.svelte';
	import { getModerationPaginationData } from '#lib/client/helpers/context.ts';
	import { onMount } from 'svelte';

	const moderationData = getModerationPaginationData();

	onMount(() => {
		moderationData.set({
			postCollectionReportPageNumber: 0,
			postReportPageNumber: 0,
			userReportPageNumber: 0,
			pendingPostsPageNumber: 0,
			postCollectionReports: [],
			postReports: [],
			userReports: [],
			pendingPosts: [],
			moderators: [],
		});
	});
</script>

<main>
	<ModerationTabs />
</main>
