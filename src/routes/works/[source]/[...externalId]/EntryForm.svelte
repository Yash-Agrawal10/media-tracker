<!--
@component
The work page's entry card: adds the work to the library, or edits and
removes its entry. Posts to the page's add, update and delete actions.
-->
<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { ratingLabels, ratings, statusLabels, statuses } from '#lib/domain.ts';
	import { partialDatePattern } from '#lib/partial-date.ts';
	import type { EntryFields } from '#lib/server/db/schema.ts';

	let {
		entry,
		form
	}: {
		/** Null when the work isn't tracked. */
		entry: EntryFields | null;
		/** The last action's result. */
		form: { message?: string; notice?: string } | null;
	} = $props();

	/** Which form is submitting. */
	let pending: 'save' | 'remove' | null = $state(null);

	// Follow the entry, but change as the fields do. The finished date is only
	// shown for a finished entry, and is kept if the status changes and back.
	let status = $derived(entry?.status ?? 'planned');
	let finished = $derived(entry?.finished ?? '');

	const onSave: SubmitFunction = () => {
		pending = 'save';
		return async ({ update }) => {
			// Keep the fields as they are, rather than resetting them after success.
			await update({ reset: false });
			pending = null;
		};
	};

	/** NOTE: Needs JavaScript, so before the page has fully loaded, delete won't ask first. */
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
			<select name="status" bind:value={status} required>
				{#each statuses as option (option)}
					<option value={option}>{statusLabels[option]}</option>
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

		{#if status === 'finished'}
			<label>
				Finished on
				<input
					name="finished"
					bind:value={finished}
					pattern={partialDatePattern}
					placeholder="Year, month or day, e.g. 2024-03"
					title="A year, month or day: 2024, 2024-03 or 2024-03-15"
				/>
			</label>
		{:else}
			<!-- The form always sends every field, and an empty one means no date. -->
			<input type="hidden" name="finished" value="" />
		{/if}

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
