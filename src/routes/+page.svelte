<script lang="ts">
	import ListItem from '$lib/components/ListItem.svelte';
	import Message from '$lib/components/Message.svelte';
	import { RETROLIST_SUBTITLE, RETROLIST_TITLE } from '$lib/config.js';
	import { currentSubtitle, currentTitle } from '$lib/stores.js';
	import { ListIcon } from 'svelte-feather-icons';

	export let data;

	$currentTitle = RETROLIST_TITLE;
	$currentSubtitle = RETROLIST_SUBTITLE;
</script>

<nav>
	<ul>
		{#each data.lists as list (list.uuid)}
			<li>
				<ListItem {list}>
					<ListIcon class="icon" size="24" />
				</ListItem>
			</li>
		{:else}
			<Message message={'You have no lists yet'}></Message>
		{/each}
	</ul>
</nav>

<style lang="scss">
	ul {
		margin-top: 0;

		li {
			font-size: var(--font-size-1);
			background-color: var(--background-color-transparent);
		}
	}
</style>
