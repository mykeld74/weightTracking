import { and, count, eq, ne } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { invitation, user, verification } from '$lib/server/db/schema';

/** True when removing this admin would leave other accounts with nobody to manage them. */
export async function isLastAdminWithOthers(userId: string): Promise<boolean> {
	const [admins] = await db
		.select({ total: count() })
		.from(user)
		.where(and(eq(user.role, 'admin'), ne(user.id, userId)));
	if (admins?.total) return false;

	const [others] = await db.select({ total: count() }).from(user).where(ne(user.id, userId));
	return Boolean(others?.total);
}

/**
 * Permanently removes an account. ON DELETE CASCADE covers everything keyed by
 * user id (entries, photos, sessions, API keys, invitations they sent); the two
 * tables below refer to the person without a foreign key.
 */
export async function deleteAccount(account: { id: string; email: string }): Promise<void> {
	// Outstanding password-reset tokens.
	await db.delete(verification).where(eq(verification.value, account.id));
	// The invitation that was addressed to them.
	await db.delete(invitation).where(eq(invitation.email, account.email.toLowerCase()));
	await db.delete(user).where(eq(user.id, account.id));
}
