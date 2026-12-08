<script lang="ts">
	import StatusPill from '#lib/components/StatusPill.svelte';
	import WorkCard from '#lib/components/WorkCard.svelte';
	import { appName, creatorLabels, mediumLabels, mediums } from '#lib/domain.ts';
	import { yearOf } from '#lib/partial-date.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/**
	 * Follows the URL, but changes as soon as the dropdown does, so the creator
	 * placeholder can say "Artist" or "Author" before searching.
	 */
	let medium = $derived(data.query.medium);
</script>

<svelte:head>
	<title>Search · {appName}</title>
</svelte:head>

<h1>Search</h1>

<form class="search card" method="GET">
	<select name="medium" bind:value={medium} aria-label="Medium">
		{#each mediums as option (option)}
			<option value={option}>{mediumLabels[option]}</option>
		{/each}
	</select>
	<input
		class="title"
		name="title"
		placeholder="Title"
		aria-label="Title"
		value={data.query.title}
		required
	/>
	<input
		class="creator"
		name="creator"
		placeholder="{creatorLabels[medium]} (optional)"
		aria-label={creatorLabels[medium]}
		value={data.query.creator}
	/>
	<button>Search</button>
</form>

{#if data.results === null}
	<p class="hint">Search albums from MusicBrainz and books from Open Library.</p>
{:else if data.results.length === 0}
	<div class="empty card">
		<h2>No results</h2>
		<p>Try a shorter title, or leave out the {creatorLabels[data.query.medium].toLowerCase()}.</p>
	</div>
{:else}
	<p class="count">
		{data.results.length}
		{data.results.length === 1 ? 'result' : 'results'} for “{data.query.title}”
	</p>

	<ul class="work-grid">
		{#each data.results as result (result.externalId)}
			<li>
				<WorkCard
					href="/works/{result.source}/{result.externalId}"
					medium={data.query.medium}
					title={result.title}
					creators={result.creators.join(', ')}
					coverUrl={result.coverUrl}
				>
					{#if result.entry}
						<StatusPill status={result.entry.status} />
					{/if}
					{#if result.released}
						<span>{yearOf(result.released)}</span>
					{/if}
				</WorkCard>
			</li>
		{/each}
	</ul>
{/if}

<style>
	/* One row on wide screens; the inputs wrap onto their own lines when narrow. */
	.search {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-3);
		margin-bottom: var(--space-8);
		padding: var(--space-4);
	}

	.title {
		flex: 2 1 14rem;
	}

	.creator {
		flex: 1 1 11rem;
	}

	.hint,
	.count {
		margin: 0 0 var(--space-6);
		color: var(--text-muted);
	}

	.empty {
		max-width: 28rem;
		margin: 0 auto;
		text-align: center;
	}

	.empty p {
		margin: 0;
		color: var(--text-muted);
	}
</style>
