<script lang="ts">
	// The work page's entry card: adds the work to the library, or edits and
	// removes its entry. Posts to the page's add, update and delete actions.
	import { enhance, type SubmitFunction } from '$app/forms';
	import { ratingLabels, ratings, statusLabels, statuses } from '#lib/domain.ts';
	import type { Rating, Status } from '#lib/domain.ts';

	type Entry = { status: Status; rating: Rating | null; date: string | null; notes: string | null };

	// `entry` is null when the work isn't tracked. `form` is the last action's result.
	let {
		entry,
		form
	}: { entry: Entry | null; form: { message?: string; notice?: string } | null } = $props();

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

<section class="card">
	<h2>{entry ? 'Your entry' : 'Add to your library'}</h2>

	<!-- One form for both adding and editing, prefilled when tracked. -->
	<form class="entry" method="POST" action={entry ? '?/update' : '?/add'} use:enhance={onSave}>
		<label>
			Status
			<select name="status" required>
				{#each statuses as status (status)}
					<option value={status} selected={status === (entry?.status ?? 'planned')}>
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
					<option value={rating} selected={rating === entry?.rating}>
						{ratingLabels[rating]}
					</option>
				{/each}
			</select>
		</label>

		<label>
			Date
			<input
				name="date"
				value={entry?.date ?? ''}
				pattern={datePattern}
				placeholder="2024, 2024-03 or 2024-03-15"
			/>
		</label>

		<label class="wide">
			Notes
			<textarea name="notes" rows="4" value={entry?.notes ?? ''}></textarea>
		</label>

		<!-- Results of any action on this page, including remove. -->
		{#if form?.message}
			<p class="form-error wide" role="alert">{form.message}</p>
		{:else if form?.notice}
			<p class="form-notice wide" role="status">{form.notice}</p>
		{/if}

		<div class="wide">
			<button disabled={pending !== null}>
				{pending === 'save' ? 'Saving…' : entry ? 'Save' : 'Add to library'}
			</button>
		</div>
	</form>
</section>

{#if entry}
	<form class="remove" method="POST" action="?/delete" use:enhance={onRemove}>
		<button class="danger" disabled={pending !== null}>
			{pending === 'remove' ? 'Removing…' : 'Remove from library'}
		</button>
	</form>
{/if}

<style>
	/* Two columns when there's room; notes, messages and the button span both. */
	.entry {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
		gap: var(--space-4);
	}

	.wide {
		grid-column: 1 / -1;
	}

	label {
		display: grid;
		gap: var(--space-1);
		color: var(--text-muted);
		font-size: var(--text-sm);
		font-weight: 600;
	}

	/* The label text is small and muted, but the controls inside stay normal. */
	label :is(input, select, textarea) {
		color: var(--text);
		font-size: 1rem;
		font-weight: 400;
	}

	.remove {
		text-align: right;
	}
</style>
