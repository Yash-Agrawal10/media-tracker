<script lang="ts">
	import Cover from '#lib/components/Cover.svelte';
	import { workTypeLabels } from '#lib/domain.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Search</title>
</svelte:head>

<h1>Search</h1>

<form method="GET">
	<select name="type" value={data.query.type}>
		{#each data.types as type (type)}
			<option value={type}>{workTypeLabels[type]}</option>
		{/each}
	</select>
	<input name="title" placeholder="Title" value={data.query.title} required />
	<input name="creator" placeholder="Creator (optional)" value={data.query.creator} />
	<button>Search</button>
</form>

{#if data.results}
	{#if data.results.length === 0}
		<p>No results.</p>
	{:else}
		<!-- Preloading on hover would call the source's API for every result passed over. -->
		<ul data-sveltekit-preload-data="tap">
			{#each data.results as result (result.externalId)}
				<li>
					<Cover url={result.coverUrl} type={data.query.type} width={64} />
					<div>
						<a href="/works/{result.source}/{result.externalId}">{result.title}</a>
						{result.creators.join(', ')}
						{#if result.year}({result.year}){/if}
					</div>
				</li>
			{/each}
		</ul>
	{/if}
{/if}

<style>
	ul {
		padding: 0;
		list-style: none;
	}

	li {
		display: flex;
		gap: 0.75rem;
		align-items: center;
		margin-bottom: 0.5rem;
	}
</style>
