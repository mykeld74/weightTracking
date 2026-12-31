import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { APIError } from 'better-auth/api';
import type { Actions, PageServerLoad } from './$types';
import { auth } from '$lib/server/auth';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/schema';
import { deleteAccount, isLastAdminWithOthers } from '$lib/server/deleteAccount';
import { consumeAll, pruneThrottle } from '$lib/server/throttle';

// Deliberately outside `(app)`: accounts still awaiting approval, or with access
// revoked, must be able to delete themselves too.
export const load: PageServerLoad = (event) => ({
	email: event.locals.user?.email ?? null,
	deleted: !event.locals.user && event.url.searchParams.has('done')
});

export const actions: Actions = {
	default: async (event) => {
		const current = event.locals.user;
		if (!current) redirect(302, '/login');

		const formData = await event.request.formData();
		const password = formData.get('password')?.toString() ?? '';
		if (!password || formData.get('confirm') !== 'yes') {
			return fail(400, { message: 'Enter your password and tick the confirmation box.' });
		}

		const throttle = await consumeAll([
			{ key: `delete:ip:${event.getClientAddress()}`, rule: { max: 10, windowSeconds: 3600 } },
			{ key: `delete:user:${current.id}`, rule: { max: 5, windowSeconds: 3600 } }
		]);
		if (!throttle.allowed) {
			return fail(429, { message: 'Too many attempts. Try again later.' });
		}
		await pruneThrottle();

		try {
			await auth.api.verifyPassword({ body: { password }, headers: event.request.headers });
		} catch (error) {
			if (error instanceof APIError) {
				return fail(400, { message: 'That password is incorrect.' });
			}
			throw error;
		}

		// Read the role from the database: the session cookie cache can be stale.
		const [row] = await db
			.select({ role: user.role })
			.from(user)
			.where(eq(user.id, current.id))
			.limit(1);
		if (row?.role === 'admin' && (await isLastAdminWithOthers(current.id))) {
			return fail(400, {
				message: 'You are the only admin. Make someone else an admin first, under Accounts.'
			});
		}

		await deleteAccount(current);
		// Clears the session cookies, including the cached copy.
		await auth.api.signOut({ headers: event.request.headers });

		redirect(303, '/delete-account?done=1');
	}
};
