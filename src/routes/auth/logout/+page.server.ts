import { deleteSessionCookie, invalidateSession } from '$lib/server/auth';
import { fail, redirect } from '@sveltejs/kit';

export const actions = {
	default: async (event) => {
		if (!event.locals.session) {
			return fail(401);
		}

		await invalidateSession(event.locals.session.id);
		deleteSessionCookie(event.cookies);

		throw redirect(302, '/auth/login');
	}
};
