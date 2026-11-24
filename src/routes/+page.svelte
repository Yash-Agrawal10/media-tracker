<script lang="ts">
	import { ratingLabels, statusLabels, workTypeLabels } from '#lib/domain.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Library</title>
</svelte:head>

<h1>Library</h1>

{#if data.entries.length === 0}
	<p>Nothing tracked yet. <a href="/search">Search for something to add.</a></p>
{:else}
	<!-- Work pages call the source's API, so don't preload them on hover. -->
	<table data-sveltekit-preload-data="tap">
		<thead>
			<tr>
				<th>Title</th>
				<th>Creators</th>
				<th>Type</th>
				<th>Year</th>
				<th>Status</th>
				<th>Rating</th>
				<th>Date</th>
				<th>Notes</th>
			</tr>
		</thead>
		<tbody>
			{#each data.entries as entry (entry.id)}
				<tr>
					<td><a href="/works/{entry.source}/{entry.externalId}">{entry.title}</a></td>
					<td>{entry.creators.map((c) => c.name).join(', ')}</td>
					<td>{workTypeLabels[entry.type]}</td>
					<td>{entry.year ?? ''}</td>
					<td>{statusLabels[entry.status]}</td>
					<td>{entry.rating ? ratingLabels[entry.rating] : ''}</td>
					<td>{entry.date ?? ''}</td>
					<td>{entry.notes ?? ''}</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/if}
