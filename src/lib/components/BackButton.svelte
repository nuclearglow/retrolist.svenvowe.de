<script lang="ts">
	import { goto } from '$app/navigation';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
</script>

<button type="button" onclick={() => goto('/')}>
	<ArrowLeft size={32} />
</button>

<style lang="scss">
	button {
		height: 32px;
		padding: 0;
		color: var(--primary-color);
	}
</style>
