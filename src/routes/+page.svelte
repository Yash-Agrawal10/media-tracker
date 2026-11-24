<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<h1>Library</h1>

{#if data.entries.length === 0}
	<p>Nothing tracked yet.</p>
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
					<td>{entry.type}</td>
					<td>{entry.year ?? ''}</td>
					<td>{entry.status}</td>
					<td>{entry.rating ?? ''}</td>
					<td>{entry.date ?? ''}</td>
					<td>{entry.notes ?? ''}</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/if}

<style>
	table {
		border-collapse: collapse;
	}

	th,
	td {
		padding: 0.4rem 0.8rem;
		border-bottom: 1px solid #ddd;
		text-align: left;
		vertical-align: top;
	}
</style>
