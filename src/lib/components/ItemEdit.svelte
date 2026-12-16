<script lang="ts">
	import { applyAction, deserialize } from '$app/forms';
	import { invalidate, invalidateAll } from '$app/navigation';
	import Save from '@lucide/svelte/icons/save';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Upload from '@lucide/svelte/icons/upload';

	import { getEmptyItem, validateUUID } from '$lib/util';
	import type { Item } from '@prisma/client';
	import { isUndefined } from 'lodash-es';
	import '../../styles/modules/item.scss';

	type Props = {
		item?: Partial<Item>;
		listUuid: string;
		/** Called after an existing item was saved. */
		onsaved?: () => void;
	};

	let { item = getEmptyItem(), listUuid, onsaved }: Props = $props();

	// The buttons change it. New data from the server replaces it.
	let quantity = $derived(item.quantity ?? 1);

	const createMode = $derived(isUndefined(item.uuid));
	const action = $derived(createMode ? '/item/create' : `/item/${item.uuid}?/update`);

	async function handleDelete(event: SubmitEvent) {
		event.preventDefault();
		const { uuid } = item;

		if (!uuid || !validateUUID(uuid)) {
			console.error('Invalid item UUID:', item.uuid);
			return;
		}

		const data = new FormData(event.target as HTMLFormElement);
		data.append('uuid', uuid);

		const response = await fetch(`/item/${item.uuid}?/delete`, {
			method: 'POST',
			body: data
		});

		const result = deserialize(await response.text());

		if (result.type === 'success') {
			await invalidate(`/list/${listUuid}/`);
			await invalidateAll();
			return;
		}

		applyAction(result);
	}

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		const target = event.target as HTMLFormElement;

		const data = new FormData(target);
		data.append('quantity', quantity.toString());

		if (!validateUUID(listUuid)) {
			console.error('Invalid list UUID:', listUuid);
			return;
		}
		data.append('listUuid', listUuid);

		const response = await fetch(action, {
			method: 'POST',
			body: data
		});

		const result = deserialize(await response.text());

		if (result.type === 'success') {
			// invalidate the list view, this page and reset the form
			await invalidate(`/list/${listUuid}/`);
			await invalidateAll();
			target?.reset?.();
			// leave the edit mode of the parent component
			if (!createMode) {
				onsaved?.();
			}
		} else {
			applyAction(result);
		}
	}
</script>

<dialog id="deleteConfirmation" popover="manual">
	<form method="POST" action="/item/{item.uuid}?/delete" onsubmit={handleDelete}>
		<h3>Delete "{item.title}" ?</h3>

		<button
			popovertarget="deleteConfirmation"
			popovertargetaction="hide"
			class="btn btn-small btn-primary btn-ghost"
		>
			Confirm
		</button>

		<button
			type="button"
			popovertarget="deleteConfirmation"
			popovertargetaction="hide"
			class="btn btn-small btn-error btn-ghost"
		>
			Cancel
		</button>
	</form>
</dialog>

<div class="item-edit">
	{#if !createMode}
		<button
			type="button"
			popovertarget="deleteConfirmation"
			popovertargetaction="show"
			class="btn btn-small btn-primary btn-ghost"
		>
			<Trash2 size={20} />
		</button>
	{/if}

	<div class="amount">
		<button
			type="button"
			class="btn btn-small btn-primary btn-ghost"
			onclick={() => (quantity += 1)}
		>
			+
		</button>

		<span class={quantity > 1 ? 'more' : ''}>
			{quantity}x
		</span>

		<button
			type="button"
			class="btn btn-small btn-primary btn-ghost"
			onclick={() => (quantity = Math.max(1, quantity - 1))}
		>
			-
		</button>
	</div>

	<form method="POST" onsubmit={handleSubmit}>
		<input
			id="title"
			name="title"
			type="text"
			minLength={1}
			required
			placeholder="I need..."
			autoComplete="off"
			value={item.title}
		/>

		<button type="submit" class="btn btn-small btn-primary btn-ghost">
			{#if createMode}
				<Upload size={32} />
			{:else}
				<Save />
			{/if}
		</button>
	</form>
</div>

<style lang="scss">
	.item-edit {
		display: flex;
		justify-content: flex-end;
		align-items: center;
		gap: var(--size-2);

		button[type='button'] {
			cursor: pointer;
			color: var(--error-color);
		}

		.amount {
			display: flex;
			justify-content: space-around;
			align-items: center;

			gap: var(--size-1);
			font-size: var(--font-size-3);

			.more {
				color: var(--subtitle-color);
			}
		}

		form {
			display: flex;
			justify-content: flex-end;
			align-items: center;
			gap: var(--size-2);

			input {
				padding: var(--size-1);
				text-indent: var(--size-2);
			}

			button[type='submit'] {
				cursor: pointer;
			}
		}
	}
</style>
