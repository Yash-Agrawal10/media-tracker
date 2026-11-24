<script lang="ts">
	import { ratingLabels, ratings, statusLabels, statuses, workTypeLabels } from '#lib/domain.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// A string, since braces in a markup attribute would be read as Svelte expressions.
	const datePattern = String.raw`\d{4}(-\d{2}(-\d{2})?)?`;

	// NOTE: Needs JavaScript, so before the page has fully loaded, delete won't ask first.
	function confirmDelete(event: SubmitEvent) {
		if (!confirm('Remove this from your library?')) event.preventDefault();
	}
</script>

<svelte:head>
	<title>{data.work.title}</title>
</svelte:head>

<h1>{data.work.title}</h1>

<!-- e.g. "Radiohead · 2000 · album", skipping missing parts. -->
<p>
	{[data.work.creators.map((c) => c.name).join(', '), data.work.year, workTypeLabels[data.work.type]]
		.filter(Boolean)
		.join(' · ')}
</p>

<p>{data.entry ? `In your library (${statusLabels[data.entry.status]})` : 'Not tracked'}</p>

<!-- One form for both adding and editing, prefilled when tracked. -->
<form class="entry" method="POST" action={data.entry ? '?/update' : '?/add'}>
	<label>
		Status
		<select name="status" required>
			{#each statuses as status (status)}
				<option value={status} selected={status === (data.entry?.status ?? 'planned')}>
					{statusLabels[status]}
				</option>
			{/each}
		</select>
	</label>

	<label>
		Rating
		<select name="rating">
			<option value="">—</option>
			{#each ratings as rating (rating)}
				<option value={rating} selected={rating === data.entry?.rating}>
					{ratingLabels[rating]}
				</option>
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
		<textarea name="notes" rows="4" value={data.entry?.notes ?? ''}></textarea>
	</label>

	<!-- Errors from any action on this page, including remove. -->
	{#if form?.message}
		<p class="error" role="alert">{form.message}</p>
	{/if}

	<button>{data.entry ? 'Save' : 'Add to library'}</button>
</form>

{#if data.entry}
	<form class="remove" method="POST" action="?/delete" onsubmit={confirmDelete}>
		<button>Remove from library</button>
	</form>
{/if}

<style>
	.entry {
		display: grid;
		gap: 0.75rem;
		max-width: 24rem;
	}

	label {
		display: grid;
		gap: 0.25rem;
	}

	.entry button {
		justify-self: start;
	}

	.error {
		margin: 0;
		color: #b00020;
	}

	.remove {
		margin-top: 2rem;
	}
</style>
