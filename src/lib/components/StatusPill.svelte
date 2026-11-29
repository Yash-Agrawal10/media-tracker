<!-- @component An entry's status as a small colored label, e.g. "● Finished". -->
<script lang="ts">
	import { statusLabels, type Status } from '#lib/domain.ts';

	let { status }: { status: Status } = $props();
</script>

<span class="pill" style:--color="var(--status-{status})">{statusLabels[status]}</span>

<style>
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 0.4em;
		padding: 0.15em 0.65em;
		border-radius: 999px;
		background: color-mix(in srgb, var(--color) 14%, transparent);
		color: var(--color);
		font-size: var(--text-sm);
		font-weight: 600;
		white-space: nowrap;
	}

	.pill::before {
		content: '';
		width: 0.5em;
		height: 0.5em;
		border-radius: 50%;
		background: currentColor;
	}
</style>
