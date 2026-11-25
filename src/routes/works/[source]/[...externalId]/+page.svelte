<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import Cover from '#lib/components/Cover.svelte';
	import StatusPill from '#lib/components/StatusPill.svelte';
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
	<title>{data.work.title} · Media Tracker</title>
</svelte:head>

<!-- The cover, blurred and enlarged, tints the top of the page. A background
     image rather than an <img>, so a missing cover just shows nothing. -->
{#if data.work.coverUrl}
	<div class="backdrop" aria-hidden="true">
		<div style:background-image="url({data.work.coverUrl})"></div>
	</div>
{/if}

<!-- Cover on the left; details, the entry form and remove stacked on the right. -->
<div class="layout">
	<div class="cover">
		<Cover url={data.work.coverUrl ?? null} type={data.work.type} width={240} />
	</div>

	<div class="content">
		<section class="details">
			<p class="type">{workTypeLabels[data.work.type]}{data.work.year ? ` · ${data.work.year}` : ''}</p>
			<h1>{data.work.title}</h1>
			{#if data.work.creators.length > 0}
				<p class="creators">{data.work.creators.map((c) => c.name).join(', ')}</p>
			{/if}
			{#if data.entry}
				<StatusPill status={data.entry.status} />
			{:else}
				<p class="untracked">Not in your library</p>
			{/if}
		</section>

	<section class="card">
		<h2>{data.entry ? 'Your entry' : 'Add to your library'}</h2>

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

			<label class="wide">
				Notes
				<textarea name="notes" rows="4" value={data.entry?.notes ?? ''}></textarea>
			</label>

			<!-- Results of any action on this page, including remove. -->
			{#if form?.message}
				<p class="error wide" role="alert">{form.message}</p>
			{:else if form?.notice}
				<p class="notice wide" role="status">{form.notice}</p>
			{/if}

			<div class="wide">
				<button disabled={pending !== null}>
					{pending === 'save' ? 'Saving…' : data.entry ? 'Save' : 'Add to library'}
				</button>
			</div>
		</form>
	</section>

	{#if data.entry}
		<form class="remove" method="POST" action="?/delete" use:enhance={onRemove}>
			<button class="danger" disabled={pending !== null}>
				{pending === 'remove' ? 'Removing…' : 'Remove from library'}
			</button>
		</form>
	{/if}
	</div>
</div>

<style>
	/* Spans the page width (it's positioned against the page, not this component),
	   and clips the blur, whose edges would otherwise show as soft lines. */
	.backdrop {
		position: absolute;
		inset: 0 0 auto;
		z-index: -1;
		height: 34rem;
		overflow: hidden;
		/* Fades into the page background towards the bottom. */
		mask-image: linear-gradient(to bottom, black 35%, transparent);
	}

	.backdrop div {
		position: absolute;
		inset: -6rem;
		background-position: center;
		background-size: cover;
		filter: blur(64px) saturate(1.5);
		opacity: 0.4;
	}

	.layout {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: var(--space-8) 2.5rem;
		align-items: start;
	}

	/* One column on narrow screens, cover first. */
	@media (max-width: 720px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}

	.cover {
		justify-self: start;
		border-radius: var(--radius-sm);
		box-shadow: var(--shadow-lg);
	}

	.content {
		display: grid;
		gap: var(--space-6);
		min-width: 0;
	}

	.details {
		padding-top: var(--space-4);
	}

	.type {
		margin: 0 0 var(--space-2);
		color: var(--text-muted);
		font-size: var(--text-sm);
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	h1 {
		margin-bottom: var(--space-2);
		font-size: clamp(var(--text-xl), 5vw, 3rem);
	}

	.creators {
		margin: 0 0 var(--space-4);
		font-size: var(--text-lg);
	}

	.untracked {
		margin: 0;
		color: var(--text-muted);
	}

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
