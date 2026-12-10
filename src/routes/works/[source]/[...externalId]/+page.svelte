<script lang="ts">
	import Cover from '#lib/components/Cover.svelte';
	import { byline } from '#lib/byline.ts';
	import { countryName } from '#lib/country.ts';
	import { appName, formLabels, mediumLabels } from '#lib/domain.ts';
	import { yearOf } from '#lib/partial-date.ts';
	import EntryForm from './EntryForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const names = $derived(byline(data.work.medium, data.work.properties));

	// e.g. "Show · 2023 · Animation · Japan", leaving out what's unknown.
	const facts = $derived.by(() => {
		const { medium, released, properties } = data.work;
		return [
			mediumLabels[medium],
			released && yearOf(released),
			properties.form && formLabels[properties.form],
			properties.country?.map(countryName).join(', ')
		]
			.filter(Boolean)
			.join(' · ');
	});
</script>

<svelte:head>
	<title>{data.work.title} · {appName}</title>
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
		<Cover url={data.work.coverUrl} medium={data.work.medium} width={240} />
	</div>

	<div class="content">
		<section class="details">
			<h1>{data.work.title}</h1>
			{#if names}
				<p class="byline">{names}</p>
			{/if}
			<p class="facts">{facts}</p>
		</section>

		<EntryForm entry={data.entry} {form} />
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

	/* Capped, so the form's fields don't stretch across a wide page. */
	.content {
		display: grid;
		gap: var(--space-6);
		min-width: 0;
		max-width: 48rem;
	}

	.details {
		padding-top: var(--space-4);
	}

	h1 {
		margin-bottom: var(--space-2);
		font-size: clamp(var(--text-2xl), 5vw, 3.5rem);
	}

	.byline {
		margin: 0 0 var(--space-1);
		font-size: var(--text-lg);
	}

	.facts {
		margin: 0;
		color: var(--text-muted);
	}
</style>
