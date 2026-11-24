<script lang="ts">
	import { ratings, statuses } from '#lib/domain.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// A string, since braces in a markup attribute would be read as Svelte expressions.
	const datePattern = String.raw`\d{4}(-\d{2}(-\d{2})?)?`;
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

	<form method="POST">
		<label>
			Status
			<select name="status" required>
				{#each statuses as status (status)}
					<option value={status} selected={status === 'planned'}>{status}</option>
				{/each}
			</select>
		</label>

		<label>
			Rating
			<select name="rating">
				<option value="">—</option>
				{#each ratings as rating (rating)}
					<option value={rating}>{rating}</option>
				{/each}
			</select>
		</label>

		<label>
			Date
			<input name="date" pattern={datePattern} placeholder="2024, 2024-03 or 2024-03-15" />
		</label>

		<label>
			Notes
			<textarea name="notes"></textarea>
		</label>

		<button>Add to library</button>
	</form>

	{#if form?.message}
		<p>{form.message}</p>
	{/if}
{/if}
