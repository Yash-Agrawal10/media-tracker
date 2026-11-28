<script lang="ts">
	import { goto } from '$app/navigation';
	import StatusPill from '#lib/components/StatusPill.svelte';
	import WorkCard from '#lib/components/WorkCard.svelte';
	import {
		appName,
		ratingLabels,
		statuses,
		statusLabels,
		workTypePluralLabels,
		workTypes
	} from '#lib/domain.ts';
	import {
		arrange,
		directionLabels,
		sortLabels,
		sorts,
		viewHref,
		type Sort
	} from '#lib/library.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const view = $derived(data.view);

	const typeCounts = $derived(
		workTypes
			.map((type) => ({ type, count: data.entries.filter((e) => e.type === type).length }))
			.filter(({ count }) => count > 0)
	);
	const ofType = $derived(data.entries.filter((e) => !view.type || e.type === view.type));
	const statusCounts = $derived(
		statuses.map((status) => ({ status, count: ofType.filter((e) => e.status === status).length }))
	);

	const sections = $derived.by(() => {
		const shown = arrange(data.entries, view);
		return workTypes
			.map((type) => ({ type, entries: shown.filter((e) => e.type === type) }))
			.filter((section) => section.entries.length > 0);
	});

	// The options all come from `sorts`, so the value is always a Sort.
	function changeSort(event: Event & { currentTarget: HTMLSelectElement }) {
		goto(viewHref({ ...view, sort: event.currentTarget.value as Sort, reverse: false }));
	}
</script>

<svelte:head>
	<title>Library · {appName}</title>
</svelte:head>

<div class="heading">
	<h1>Library</h1>
	{#if data.entries.length > 0}
		<div class="sort">
			<!-- Applies on change, so it needs JavaScript. -->
			<select aria-label="Sort" onchange={changeSort}>
				{#each sorts as sort (sort)}
					<option value={sort} selected={sort === view.sort}>{sortLabels[sort]}</option>
				{/each}
			</select>
			<!-- Shows the current direction; clicking flips it. -->
			<a
				class="direction"
				href={viewHref({ ...view, reverse: !view.reverse })}
				title="Reverse the order"
			>
				{directionLabels[view.sort][view.reverse ? 1 : 0]} <span aria-hidden="true">⇅</span>
			</a>
		</div>
	{/if}
</div>

{#if data.entries.length === 0}
	<div class="empty card">
		<h2>Nothing here yet</h2>
		<p>Find an album or book and add it to start your library.</p>
		<a class="button" href="/search">Search</a>
	</div>
{:else}
	<!-- Plain links, so filtering works before the page has fully loaded. -->
	<nav class="filters" aria-label="Filters">
		{#if typeCounts.length > 1}
			<div class="chips">
				<a href={viewHref({ ...view, type: null })} aria-current={!view.type || undefined}>
					All <span>{data.entries.length}</span>
				</a>
				{#each typeCounts as { type, count } (type)}
					<a href={viewHref({ ...view, type })} aria-current={view.type === type || undefined}>
						{workTypePluralLabels[type]} <span>{count}</span>
					</a>
				{/each}
			</div>
		{/if}
		<div class="chips">
			<a href={viewHref({ ...view, status: null })} aria-current={!view.status || undefined}>
				Any status <span>{ofType.length}</span>
			</a>
			{#each statusCounts as { status, count } (status)}
				<a href={viewHref({ ...view, status })} aria-current={view.status === status || undefined}>
					{statusLabels[status]} <span>{count}</span>
				</a>
			{/each}
		</div>
	</nav>

	{#if sections.length === 0}
		<div class="empty card">
			<h2>Nothing matches</h2>
			<p>Nothing in your library matches these filters.</p>
			<a class="button" href={viewHref({ ...view, type: null, status: null })}>Show everything</a>
		</div>
	{/if}

	{#each sections as section (section.type)}
		<section>
			<h2>{workTypePluralLabels[section.type]} <span>{section.entries.length}</span></h2>

			<ul class="work-grid">
				{#each section.entries as entry (entry.id)}
					<li>
						<WorkCard
							href="/works/{entry.source}/{entry.externalId}"
							type={entry.type}
							title={entry.title}
							creators={entry.creators.map((c) => c.name).join(', ')}
							coverUrl={entry.coverUrl}
						>
							<StatusPill status={entry.status} />
							{#if entry.rating}
								<span>{ratingLabels[entry.rating]}</span>
							{/if}
						</WorkCard>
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
		align-items: center;
		justify-content: space-between;
		margin-bottom: var(--space-4);
	}

	.heading h1 {
		margin: 0;
	}

	.sort {
		display: flex;
		gap: var(--space-2);
		align-items: center;
	}

	/* Sized like the select beside it, but plainer, since it's secondary. */
	.direction {
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		background: var(--surface);
		color: var(--text);
		white-space: nowrap;
		transition: border-color var(--transition);
	}

	.direction:hover {
		border-color: var(--accent);
		text-decoration: none;
	}

	.direction span {
		color: var(--text-muted);
	}

	.filters {
		display: grid;
		gap: var(--space-2);
		margin-bottom: var(--space-8);
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.chips a {
		padding: var(--space-1) var(--space-3);
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--surface);
		color: var(--text);
		font-size: var(--text-sm);
		font-weight: 500;
		transition:
			border-color var(--transition),
			background var(--transition);
	}

	.chips a:hover {
		border-color: var(--accent);
		text-decoration: none;
	}

	.chips a[aria-current] {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--accent);
	}

	.chips span {
		margin-left: var(--space-1);
		color: var(--text-muted);
	}

	.chips a[aria-current] span {
		color: inherit;
		opacity: 0.8;
	}

	section + section {
		margin-top: var(--space-8);
	}

	h2 span {
		color: var(--text-muted);
		font-weight: 500;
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
