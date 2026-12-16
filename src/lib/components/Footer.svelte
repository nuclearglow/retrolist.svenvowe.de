<script lang="ts">
	import { version } from '$app/environment';
	import { page } from '$app/state';
	import CirclePlus from '@lucide/svelte/icons/circle-plus';
	import User from '@lucide/svelte/icons/user';
	import { isEmpty } from 'lodash-es';
	import BackButton from './BackButton.svelte';
	import ItemEdit from './ItemEdit.svelte';
	import WebSocketStatus from './WebSocketStatus.svelte';

	const listUuid = $derived(
		page.url.pathname.match(
			/\/list\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/
		)?.[1] ?? ''
	);

	const displayMode = $derived.by(() => {
		const path = page.url.pathname;
		if (path === '/') return 'listCreate';
		if (path.includes('/list/') && !isEmpty(listUuid) && !path.endsWith('edit/')) return 'listEdit';
		if (path.includes('/auth/login')) return 'login';
		return 'other';
	});
</script>

<footer>
	{#if displayMode !== 'login'}
		<div class="left">
			{#if displayMode !== 'listCreate'}
				<BackButton />
			{/if}
			<a href="/profile">
				<User size={32} />
			</a>
			<WebSocketStatus />
		</div>

		<div class="right">
			{#if displayMode === 'listCreate'}
				<a class="create" href="/list/create">
					<CirclePlus size={32} />
					New RetroList...
				</a>
			{:else if displayMode === 'listEdit'}
				<ItemEdit {listUuid} />
			{/if}
		</div>
	{:else}
		<div class="right">
			Retrolist {version}
		</div>
	{/if}
</footer>

<style lang="scss">
	footer {
		grid-area: footer;
		width: 100%;
		height: var(--footer-height);

		padding: var(--size-1) var(--size-4) 0;

		&::before {
			content: '';
			position: absolute;
			bottom: var(--footer-height);
			box-shadow: 0 -8px 16px 8px var(--background-color-transparent);

			width: 100%;
		}

		&,
		.left {
			display: flex;
			align-items: safe center;
			justify-content: flex-start;
			gap: var(--size-2);
		}

		.left {
			min-width: 120px;
		}

		.create {
			display: flex;
			align-items: center;
			gap: var(--size-2);

			:global(svg) {
				color: var(--font-color);
			}
		}

		.right {
			display: flex;
			justify-content: right;
			width: 100%;
			text-align: right;
			white-space: nowrap;
		}
	}
</style>
