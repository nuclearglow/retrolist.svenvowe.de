import prisma from '$lib/prisma';
import { error, redirect } from '@sveltejs/kit';

/*
 * Access checks. Each `load` and each action must call one of them: SvelteKit does not run `load`
 * before an action, and a random UUID in the address is no protection.
 */

/** Returns the logged in user. Sends all others to the login page. */
export function requireUser(locals: App.Locals) {
	if (!locals.user) {
		throw redirect(303, '/auth/login');
	}
	return locals.user;
}

/** Returns the admin. Sends other users to the start page. */
export function requireAdmin(locals: App.Locals) {
	const user = requireUser(locals);
	if (user.email !== process.env.ADMIN_USER_EMAIL) {
		throw redirect(303, '/');
	}
	return user;
}

/** The list must belong to the user. A list of another user gives the same answer as no list. */
export async function requireList(locals: App.Locals, uuid: string | undefined) {
	const user = requireUser(locals);
	// Prisma ignores an undefined filter, so check the value first.
	const list =
		uuid &&
		(await prisma.list.findFirst({ where: { uuid, userId: user.id }, select: { uuid: true } }));
	if (!list) {
		throw error(404, 'List not found');
	}
	return { user, listUuid: list.uuid };
}

/** The item must be in a list of the user. */
export async function requireItem(locals: App.Locals, uuid: string | undefined) {
	const user = requireUser(locals);
	const item =
		uuid &&
		(await prisma.item.findFirst({
			where: { uuid, lists: { userId: user.id } },
			select: { list_uuid: true }
		}));
	if (!item) {
		throw error(404, 'Item not found');
	}
	return { user, listUuid: item.list_uuid };
}
