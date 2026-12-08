<!--
@component
A work in a grid: cover, title and creators, linking to its page. Anything
passed as children (e.g. a status pill or year) goes on a line below.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Cover from '#lib/components/Cover.svelte';
	import type { Medium } from '#lib/domain.ts';

	let {
		href,
		medium,
		title,
		creators,
		coverUrl,
		children
	}: {
		href: string;
		medium: Medium;
		title: string;
		creators: string;
		coverUrl: string | null;
		children?: Snippet;
	} = $props();
</script>

<!-- The whole card is the link, so it's one large target. -->
<a class="work" {href}>
	<div class="cover">
		<Cover url={coverUrl} {medium} />
	</div>
	<p class="title">{title}</p>
	<p class="creators">{creators}</p>
	{#if children}
		<div class="meta">{@render children()}</div>
	{/if}
</a>

<style>
	.work {
		display: block;
		color: inherit;
	}

	.work:hover {
		text-decoration: none;
	}

	.cover {
		margin-bottom: var(--space-2);
		border-radius: var(--radius-sm);
		box-shadow: var(--shadow);
		transition:
			transform var(--transition),
			box-shadow var(--transition);
	}

	.work:hover .cover {
		box-shadow: var(--shadow-lg);
		transform: translateY(-3px);
	}

	/* Long titles and creator lists are cut off, so cards stay the same height. */
	.title,
	.creators {
		margin: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.title {
		font-weight: 600;
	}

	.creators {
		color: var(--text-muted);
		font-size: var(--text-sm);
	}

	.meta {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		align-items: center;
		margin-top: var(--space-2);
		color: var(--text-muted);
		font-size: var(--text-sm);
	}
</style>
