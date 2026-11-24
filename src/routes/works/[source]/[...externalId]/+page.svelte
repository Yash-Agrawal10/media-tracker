<script lang="ts">
	import { ratings, statuses } from '#lib/domain.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// A string, since braces in a markup attribute would be read as Svelte expressions.
	const datePattern = String.raw`\d{4}(-\d{2}(-\d{2})?)?`;

	// NOTE: Needs JavaScript, so before the page has fully loaded, delete won't ask first.
	function confirmDelete(event: SubmitEvent) {
		if (!confirm('Remove this from your library?')) event.preventDefault();
	}
</script>

<h1>{data.work.title}</h1>

<p>
	{data.work.creators.map((c) => c.name).join(', ')}
	{#if data.work.year}({data.work.year}){/if}
</p>
<p>{data.work.type}</p>

<p>{data.entry ? 'In your library' : 'Not tracked'}</p>

<!-- One form for both adding and editing, prefilled when tracked. -->
<form method="POST" action={data.entry ? '?/update' : '?/add'}>
	<label>
		Status
		<select name="status" required>
			{#each statuses as status (status)}
				<option value={status} selected={status === (data.entry?.status ?? 'planned')}>
					{status}
				</option>
			{/each}
		</select>
	</label>

	<label>
		Rating
		<select name="rating">
			<option value="">—</option>
			{#each ratings as rating (rating)}
				<option value={rating} selected={rating === data.entry?.rating}>{rating}</option>
			{/each}
		</select>
	</label>

	<label>
		Date
		<input
			name="date"
			value={data.entry?.date ?? ''}
			pattern={datePattern}
			placeholder="2024, 2024-03 or 2024-03-15"
		/>
	</label>

	<label>
		Notes
		<textarea name="notes" value={data.entry?.notes ?? ''}></textarea>
	</label>

	<button>{data.entry ? 'Save' : 'Add to library'}</button>
</form>

{#if data.entry}
	<form method="POST" action="?/delete" onsubmit={confirmDelete}>
		<button>Remove from library</button>
	</form>
{/if}

{#if form?.message}
	<p>{form.message}</p>
{/if}
