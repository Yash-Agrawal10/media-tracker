<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<h1>{data.work.title}</h1>

<p>
	{data.work.creators.map((c) => c.name).join(', ')}
	{#if data.work.year}({data.work.year}){/if}
</p>
<p>{data.work.type}</p>

{#if data.status}
	<p>In your library ({data.status})</p>
{:else}
	<p>Not tracked</p>
{/if}
