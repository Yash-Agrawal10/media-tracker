<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import Cover from '#lib/components/Cover.svelte';
	import { ratingLabels, ratings, statusLabels, statuses, workTypeLabels } from '#lib/domain.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// A string, since braces in a markup attribute would be read as Svelte expressions.
	const datePattern = String.raw`\d{4}(-\d{2}(-\d{2})?)?`;

	// Which form is submitting.
	let pending: 'save' | 'remove' | null = $state(null);

	const onSave: SubmitFunction = () => {
		pending = 'save';
		return async ({ update }) => {
			// Keep the fields as they are, rather than resetting them after success.
			await update({ reset: false });
			pending = null;
		};
	};

	// NOTE: Needs JavaScript, so before the page has fully loaded, delete won't ask first.
	const onRemove: SubmitFunction = ({ cancel }) => {
		if (!confirm('Remove this from your library?')) return cancel();
		pending = 'remove';
		return async ({ update }) => {
			await update();
			pending = null;
		};
	};
</script>

<svelte:head>
	<title>{data.work.title}</title>
</svelte:head>

<Cover url={data.work.coverUrl ?? null} type={data.work.type} width={250} />

<h1>{data.work.title}</h1>

<!-- e.g. "Radiohead · 2000 · album", skipping missing parts. -->
<p>
	{[data.work.creators.map((c) => c.name).join(', '), data.work.year, workTypeLabels[data.work.type]]
		.filter(Boolean)
		.join(' · ')}
</p>

<p>{data.entry ? `In your library (${statusLabels[data.entry.status]})` : 'Not tracked'}</p>

<!-- One form for both adding and editing, prefilled when tracked. -->
<form
	class="entry"
	method="POST"
	action={data.entry ? '?/update' : '?/add'}
	use:enhance={onSave}
>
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

	<!-- Results of any action on this page, including remove. -->
	{#if form?.message}
		<p class="error" role="alert">{form.message}</p>
	{:else if form?.notice}
		<p class="notice" role="status">{form.notice}</p>
	{/if}

	<button disabled={pending !== null}>
		{pending === 'save' ? 'Saving…' : data.entry ? 'Save' : 'Add to library'}
	</button>
</form>

{#if data.entry}
	<form class="remove" method="POST" action="?/delete" use:enhance={onRemove}>
		<button class="danger" disabled={pending !== null}>
			{pending === 'remove' ? 'Removing…' : 'Remove from library'}
		</button>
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

	.remove {
		margin-top: 2rem;
	}
</style>
