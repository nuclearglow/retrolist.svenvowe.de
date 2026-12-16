<script lang="ts">
	type Props = { message: string; type?: 'error' | 'warning' | 'info' | 'success' };

	let { message, type = 'info' }: Props = $props();
</script>

<div
	class="terminal-alert"
	class:terminal-alert-error={type === 'error'}
	class:terminal-alert-primary={type === 'info'}
	class:terminal-alert-success={type === 'success'}
>
	{message}
</div>
