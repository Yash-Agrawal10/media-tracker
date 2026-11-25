<script lang="ts">
	import Cover from '#lib/components/Cover.svelte';
	import StatusPill from '#lib/components/StatusPill.svelte';
	import {
		ratingLabels,
		statuses,
		statusLabels,
		workTypePluralLabels,
		workTypes
	} from '#lib/domain.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// One section per type that has entries, since albums are square and books
	// portrait, and mixing them would make ragged rows.
	const sections = $derived(
		workTypes
			.map((type) => ({ type, entries: data.entries.filter((e) => e.type === type) }))
			.filter((section) => section.entries.length > 0)
	);

	// e.g. "3 finished · 1 planned", in the usual status order.
	const summary = $derived(
		statuses
			.map((status) => ({ status, count: data.entries.filter((e) => e.status === status).length }))
			.filter(({ count }) => count > 0)
			.map(({ status, count }) => `${count} ${statusLabels[status].toLowerCase()}`)
			.join(' · ')
	);
</script>

<svelte:head>
	<title>Library</title>
</svelte:head>

<div class="heading">
	<h1>Library</h1>
	{#if summary}
		<p class="summary">{summary}</p>
	{/if}
</div>

{#if data.entries.length === 0}
	<div class="empty card">
		<h2>Nothing here yet</h2>
		<p>Find an album or book and add it to start your library.</p>
		<a class="button" href="/search">Search</a>
	</div>
{:else}
	{#each sections as section (section.type)}
		<section>
			<h2>{workTypePluralLabels[section.type]} <span>{section.entries.length}</span></h2>

			<!-- Work pages call the source's API, so don't preload them on hover. -->
			<ul class="grid" data-sveltekit-preload-data="tap">
				{#each section.entries as entry (entry.id)}
					<li>
						<a class="item" href="/works/{entry.source}/{entry.externalId}">
							<div class="cover">
								<Cover url={entry.coverUrl} type={entry.type} />
							</div>
							<p class="title">{entry.title}</p>
							<p class="creators">{entry.creators.map((c) => c.name).join(', ')}</p>
							<div class="meta">
								<StatusPill status={entry.status} />
								{#if entry.rating}
									<span class="rating">{ratingLabels[entry.rating]}</span>
								{/if}
							</div>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
{/if}

<style>
	.heading {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2) var(--space-4);
		align-items: baseline;
		margin-bottom: var(--space-6);
	}

	.heading h1 {
		margin: 0;
	}

	.summary {
		margin: 0;
		color: var(--text-muted);
	}

	section + section {
		margin-top: var(--space-8);
	}

	h2 span {
		color: var(--text-muted);
		font-weight: 500;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
		gap: var(--space-6) var(--space-4);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* The whole card is the link, so it's one large target. */
	.item {
		display: block;
		color: inherit;
	}

	.item:hover {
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

	.item:hover .cover {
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
		margin-bottom: var(--space-2);
		color: var(--text-muted);
		font-size: var(--text-sm);
	}

	.meta {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		align-items: center;
	}

	.rating {
		color: var(--text-muted);
		font-size: var(--text-sm);
	}

	.empty {
		max-width: 28rem;
		margin: var(--space-8) auto;
		text-align: center;
	}

	.empty p {
		margin: 0 0 var(--space-6);
		color: var(--text-muted);
	}
</style>
