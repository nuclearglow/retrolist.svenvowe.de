<script lang="ts">
	import { applyAction, deserialize } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import type { Item } from '@prisma/client';
	import Square from '@lucide/svelte/icons/square';
	import SquareCheckBig from '@lucide/svelte/icons/square-check-big';

	let { item }: { item: Item } = $props();

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		const data = new FormData(event.target as HTMLFormElement);
		data.append('done', String(!item.done));

		const response = await fetch(`/item/${item.uuid}?/toggleDone`, {
			method: 'POST',
			body: data
		});

		const result = deserialize(await response.text());

		if (result.type === 'success') {
			await invalidateAll();
		}

		applyAction(result);
	}
</script>

<form method="POST" onsubmit={handleSubmit}>
	<button
		type="submit"
		class="btn btn-small btn-ghost"
		class:btn-success={item.done}
		class:btn-primary={!item.done}
	>
		{#if item.done}
			<SquareCheckBig class="icon" size={16} />
		{:else}
			<Square class="icon" size={16} />
		{/if}
	</button>
</form>
