<script lang="ts">
	type Props = {
		src: string;
		poster: string;
		label: string;
		width?: number;
		height?: number;
		class?: string;
	};

	let { src, poster, label, width, height, class: className = '' }: Props = $props();
</script>

<!-- User uploads have no caption tracks. -->
<!-- svelte-ignore a11y_media_has_caption -->
<video
	controls
	playsinline
	preload="none"
	{src}
	{poster}
	{width}
	{height}
	aria-label={label}
	class={className}
></video>
