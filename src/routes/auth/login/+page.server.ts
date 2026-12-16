import prisma from '$lib/prisma';
import { createSession, setSessionCookie, verifyPassword } from '$lib/server/auth';
import { fail, redirect } from '@sveltejs/kit';
export const actions = {
	default: async ({ request, cookies }) => {
		const data = await request.formData();

		// data
		const email = data.get('email') as string;
		const password = data.get('password') as string;

		// validation
		if (!email || !password) {
			return fail(400, { error: 'Required fields missing', email, password });
		}

		const user = await prisma.user.findUnique({
			where: {
				email
			}
		});

		if (!user) {
			// TODO: change that again
			return fail(400, { error: 'Invalid user', email, password });
		}

		const validPassword = await verifyPassword(user.password, password);

		if (!validPassword) {
			return fail(400, { error: 'Invalid credentials', email, password });
		}

		const session = await createSession(user.id);
		setSessionCookie(cookies, session.id);

		throw redirect(302, '/');
	}
};
