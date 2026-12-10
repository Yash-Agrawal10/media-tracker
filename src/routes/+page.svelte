<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { byline } from '#lib/byline.ts';
	import StatusPill from '#lib/components/StatusPill.svelte';
	import WorkCard from '#lib/components/WorkCard.svelte';
	import { countryName } from '#lib/country.ts';
	import {
		appName,
		formLabels,
		forms,
		mediumPluralLabels,
		ratingLabels,
		statusLabels,
		statuses
	} from '#lib/domain.ts';
	import {
		arrange,
		countShown,
		countryOptions,
		directionLabels,
		groupByMedium,
		mediumsIn,
		parseView,
		sortLabels,
		sorts,
		viewHref,
		withChoice,
		withMedium,
		type Sort,
		type View
	} from './view';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const view = $derived(parseView(page.url.searchParams));

	const libraryMediums = $derived(mediumsIn(data.entries));
	const sections = $derived(groupByMedium(arrange(data.entries, view)));
	const countries = $derived(countryOptions(data.entries, view.choices.country));

	/** What a chip linking to `target` would show, for its count. */
	const count = (target: View) => countShown(data.entries, target);

	/** The options all come from `sorts`, so the value is always a Sort. */
	function changeSort(event: Event & { currentTarget: HTMLSelectElement }) {
		goto(viewHref({ ...view, sort: event.currentTarget.value as Sort, reverse: false }));
	}

	/** The options are the country codes, plus "" for any country. */
	function changeCountry(event: Event & { currentTarget: HTMLSelectElement }) {
		goto(viewHref(withChoice(view, 'country', event.currentTarget.value || undefined)));
	}

	/**
	 * Scrolls a chip's row sideways until the chip is in view, e.g. a chosen
	 * status past the edge of a phone screen. Attached to chosen chips only.
	 */
	function reveal(chip: HTMLElement) {
		const row = chip.parentElement;
		if (!row) return;
		const hidden = chip.getBoundingClientRect().right - row.getBoundingClientRect().right;
		if (hidden > 0) row.scrollLeft += hidden + parseFloat(getComputedStyle(row).paddingRight);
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
		<p>Find an album, book or show and add it to start your library.</p>
		<a class="button" href="/search">Search</a>
	</div>
{:else}
	<!-- Plain links, so filtering works before the page has fully loaded. -->
	<nav class="filters" aria-label="Filters">
		{#if libraryMediums.length > 1}
			<div class="chips" role="group" aria-label="Medium">
				<a
					href={viewHref(withMedium(view, undefined))}
					aria-current={!view.choices.medium || undefined}
				>
					All <span>{count(withMedium(view, undefined))}</span>
				</a>
				{#each libraryMediums as medium (medium)}
					<a
						href={viewHref(withMedium(view, medium))}
						aria-current={view.choices.medium === medium || undefined}
						{@attach view.choices.medium === medium && reveal}
					>
						{mediumPluralLabels[medium]} <span>{count(withMedium(view, medium))}</span>
					</a>
				{/each}
			</div>
		{/if}
		<div class="chips" role="group" aria-label="Status">
			<a
				href={viewHref(withChoice(view, 'status', undefined))}
				aria-current={!view.choices.status || undefined}
			>
				Any status <span>{count(withChoice(view, 'status', undefined))}</span>
			</a>
			{#each statuses as status (status)}
				<a
					href={viewHref(withChoice(view, 'status', status))}
					aria-current={view.choices.status === status || undefined}
					{@attach view.choices.status === status && reveal}
				>
					{statusLabels[status]} <span>{count(withChoice(view, 'status', status))}</span>
				</a>
			{/each}
			{#if countries.length > 0}
				<!-- Applies on change, so it needs JavaScript. -->
				<select aria-label="Country" onchange={changeCountry}>
					<option value="">
						Any country ({count(withChoice(view, 'country', undefined))})
					</option>
					{#each countries as country (country)}
						<option value={country} selected={country === view.choices.country}>
							{countryName(country)} ({count(withChoice(view, 'country', country))})
						</option>
					{/each}
				</select>
			{/if}
		</div>
		<!-- Only shows have a form so far. -->
		{#if view.choices.medium === 'show'}
			<div class="chips" role="group" aria-label="Form">
				<a
					href={viewHref(withChoice(view, 'form', undefined))}
					aria-current={!view.choices.form || undefined}
				>
					Any form <span>{count(withChoice(view, 'form', undefined))}</span>
				</a>
				{#each forms as form (form)}
					<a
						href={viewHref(withChoice(view, 'form', form))}
						aria-current={view.choices.form === form || undefined}
						{@attach view.choices.form === form && reveal}
					>
						{formLabels[form]} <span>{count(withChoice(view, 'form', form))}</span>
					</a>
				{/each}
			</div>
		{/if}
	</nav>

	{#if sections.length === 0}
		<div class="empty card">
			<h2>Nothing matches</h2>
			<p>Nothing in your library matches these filters.</p>
			<a class="button" href={viewHref({ ...view, choices: {} })}>Show everything</a>
		</div>
	{/if}

	{#each sections as section (section.medium)}
		<section>
			<h2>{mediumPluralLabels[section.medium]} <span>{section.entries.length}</span></h2>

			<ul class="work-grid">
				{#each section.entries as entry (entry.id)}
					<li>
						<WorkCard
							href="/works/{entry.work.source}/{entry.work.externalId}"
							medium={entry.work.medium}
							title={entry.work.title}
							byline={byline(entry.work.medium, entry.work.properties)}
							coverUrl={entry.work.coverUrl}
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

	/* One line per row, scrolling sideways when it doesn't fit (e.g. on phones),
	   so rows don't wrap into each other. The negative margin lets it scroll to
	   the screen edge, with padding keeping the chips' rest position. */
	.chips {
		display: flex;
		gap: var(--space-2);
		margin: 0 calc(-1 * var(--space-6));
		padding: 0 var(--space-6);
		overflow-x: auto;
		scrollbar-width: none;
	}

	.chips a {
		padding: var(--space-1) var(--space-3);
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--surface);
		color: var(--text);
		font-size: var(--text-sm);
		font-weight: 500;
		white-space: nowrap;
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
		background: var(--accent);
		color: var(--on-accent);
	}

	/* Sized like the chips beside it. */
	.chips select {
		padding-top: var(--space-1);
		padding-bottom: var(--space-1);
		border-radius: 999px;
		font-size: var(--text-sm);
		font-weight: 500;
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
