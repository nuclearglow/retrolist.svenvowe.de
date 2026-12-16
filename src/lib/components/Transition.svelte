<script lang="ts">
	import { page } from '$app/state';
	import { TRANSITION_GLOBAL_DELAY, TRANSITION_GLOBAL_DURATION } from '$lib/config';
	import { REGEX_LIST_EDIT } from '$lib/constants';
	import type { Snippet } from 'svelte';
	import { fade } from 'svelte/transition';

	let { children }: { children: Snippet } = $props();

	const skipTransition = $derived(REGEX_LIST_EDIT.test(page.url.pathname));
</script>

{#if skipTransition}
	{@render children()}
{:else}
	<div
		class="transition"
		in:fade={{ delay: TRANSITION_GLOBAL_DELAY, duration: TRANSITION_GLOBAL_DURATION }}
	>
		{@render children()}
	</div>
{/if}
