<script lang="ts">
	import { enhance } from '$app/forms';
	import Progress from '$lib/components/Progress.svelte';
	import User from '@lucide/svelte/icons/user';

	let { data } = $props();
</script>

{#if data.user}
	<table>
		<caption><User size={28} /> Profile</caption>

		<tbody>
			<tr>
				<td>Email</td>
				<td>{data.user?.email}</td>
			</tr>
			<tr>
				<td>Retrolists</td>
				<td>{data.stats?.totalLists}</td>
			</tr>
			<tr>
				<td>Total Items</td>
				<td>{data.stats?.totalItems}</td>
			</tr>
			<tr>
				<td>Total Quantity</td>
				<td>{data.stats?.totalQuantity}</td>
			</tr>
			<tr>
				<td>Total Progress</td>
				<td>
					<Progress progress={data.stats?.totalProgress} />
				</td>
			</tr>
			<tr>
				<td class="actions" colspan="2">
					<form action="/auth/logout" method="post" use:enhance>
						<div class="form-group">
							<button class="btn btn-primary btn-ghost btm-small" type="submit">Logout</button>
						</div>
					</form>
				</td>
			</tr>
		</tbody>
	</table>
{/if}

<style lang="css">
	/* terminal.css makes it a flex box, which does not span the table. */
	caption {
		display: table-caption;
		font-weight: bold;
		text-align: center;

		:global(svg) {
			vertical-align: middle;
		}
	}

	.actions {
		text-align: center;
	}
</style>
