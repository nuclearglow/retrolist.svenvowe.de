<script lang="ts">
	import ItemEdit from '$lib/components/ItemEdit.svelte';
	import ItemToggleDone from '$lib/components/ItemToggleDone.svelte';
	import Pen from '@lucide/svelte/icons/pen';
	import type { Item } from '@prisma/client';
	import '../../styles/modules/item.scss';

	let { item }: { item: Item } = $props();

	let editMode = $state(false);
</script>

<div class="item terminal-alert terminal-alert-primary" class:done={item.done}>
	{#if !editMode}
		<ItemToggleDone {item} />
		<span class="quantity">{`${item.quantity}x `}</span>
		<div class="title">{item.title}</div>

		<button
			type="button"
			class="btn btn-small btn-primary btn-ghost"
			onclick={() => (editMode = !editMode)}
		>
			<Pen size={16} />
		</button>
	{:else}
		<ItemEdit {item} listUuid={item.list_uuid} onsaved={() => (editMode = false)} />
	{/if}
</div>

<style lang="scss">
	.item {
		background-color: var(--background-color-transparent);
	}
</style>
