<!--
@component
A work's cover, or a "No cover" box when it has none or it fails to load.
Blank while loading. Its shape depends on the medium (square albums, portrait
books), and without a width it fills its container, e.g. a grid card.
-->
<script lang="ts">
	import { coverAspect, type Medium } from '#lib/domain.ts';

	let { url, medium, width }: { url: string | null; medium: Medium; width?: number } = $props();

	/** Remembers which URL failed, so a new URL (e.g. after navigating) gets a fresh try. */
	let failedUrl: string | null = $state(null);
</script>

<div
	class="cover"
	style:width={width ? `${width}px` : '100%'}
	style:aspect-ratio={coverAspect[medium]}
>
	{#if url && url !== failedUrl}
		<!-- Decorative, since the title is always shown next to it. -->
		<img src={url} alt="" loading="lazy" onerror={() => (failedUrl = url)} />
	{:else}
		<span>No cover</span>
	{/if}
</div>

<style>
	.cover {
		/* Lets the label size itself relative to the box (cqi units below). */
		container-type: inline-size;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		overflow: hidden;
		border-radius: var(--radius-sm);
		background: var(--placeholder);
	}

	span {
		color: var(--text-muted);
		/* Scales with the box, but stays readable on small thumbnails. */
		font-size: clamp(10px, 8cqi, 20px);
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
