<script lang="ts">
	// A work's cover, or a "No cover" box when it has none or it fails to load.
	// Blank while loading.
	let { url, size }: { url: string | null; size: number } = $props();

	// Remembers which URL failed, so a new URL (e.g. after navigating) gets a fresh try.
	let failedUrl: string | null = $state(null);

	// Scales with the box, but stays readable on small thumbnails.
	const fontSize = $derived(Math.max(10, size / 12));
</script>

<div class="cover" style:width="{size}px" style:height="{size}px" style:font-size="{fontSize}px">
	{#if url && url !== failedUrl}
		<!-- Decorative, since the title is always shown next to it. -->
		<img
			src={url}
			alt=""
			width={size}
			height={size}
			loading="lazy"
			onerror={() => (failedUrl = url)}
		/>
	{:else}
		<span>No cover</span>
	{/if}
</div>

<style>
	.cover {
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		overflow: hidden;
		border-radius: 4px;
		background: #e5e5e5;
	}

	span {
		color: #777;
		text-align: center;
		line-height: 1.2;
	}

	img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
</style>
