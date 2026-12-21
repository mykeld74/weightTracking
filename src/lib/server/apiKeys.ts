import { error, type RequestEvent } from '@sveltejs/kit';
import { createHash, randomBytes } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { apiKey, user } from '$lib/server/db/schema';
import { consume } from '$lib/server/throttle';

const tokenPrefix = 'bl_';
const maxKeysPerUser = 10;

export type ApiKeySummary = {
	id: string;
	name: string;
	tokenPrefix: string;
	lastUsedAt: Date | null;
	createdAt: Date;
};

function hashToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

export async function listApiKeys(userId: string): Promise<ApiKeySummary[]> {
	return db
		.select({
			id: apiKey.id,
			name: apiKey.name,
			tokenPrefix: apiKey.tokenPrefix,
			lastUsedAt: apiKey.lastUsedAt,
			createdAt: apiKey.createdAt
		})
		.from(apiKey)
		.where(eq(apiKey.userId, userId))
		.orderBy(desc(apiKey.createdAt));
}

export async function createApiKey(
	userId: string,
	name: string
): Promise<{ ok: true; token: string } | { ok: false; message: string }> {
	const trimmed = name.trim().slice(0, 60) || 'API key';

	const existing = await listApiKeys(userId);
	if (existing.length >= maxKeysPerUser) {
		return { ok: false, message: `You can have at most ${maxKeysPerUser} keys. Revoke one first.` };
	}

	const token = `${tokenPrefix}${randomBytes(32).toString('base64url')}`;
	await db.insert(apiKey).values({
		id: crypto.randomUUID(),
		userId,
		name: trimmed,
		tokenHash: hashToken(token),
		tokenPrefix: token.slice(0, tokenPrefix.length + 6)
	});

	return { ok: true, token };
}

export async function revokeApiKey(userId: string, id: string): Promise<void> {
	await db.delete(apiKey).where(and(eq(apiKey.id, id), eq(apiKey.userId, userId)));
}

/**
 * Resolve `Authorization: Bearer <key>` to an approved user. Session cookies are
 * deliberately not accepted here so the key is the only way in.
 */
export async function requireApiKeyUser(event: RequestEvent, tokenOverride?: string) {
	const header = event.request.headers.get('authorization') ?? '';
	const match = /^Bearer\s+(\S+)$/i.exec(header);
	const token = tokenOverride ?? match?.[1] ?? '';
	if (!token.startsWith(tokenPrefix)) error(401, 'Missing or malformed API key');

	const ipThrottle = await consume(`apikey:ip:${event.getClientAddress()}`, {
		max: 120,
		windowSeconds: 3600
	});
	if (!ipThrottle.allowed) error(429, `Too many requests. Retry in ${ipThrottle.retryAfter}s.`);

	const [row] = await db
		.select({
			keyId: apiKey.id,
			userId: user.id,
			name: user.name,
			approvedAt: user.approvedAt,
			role: user.role,
			birthday: user.birthday,
			heightInches: user.heightInches,
			gender: user.gender,
			targetWeight: user.targetWeight
		})
		.from(apiKey)
		.innerJoin(user, eq(apiKey.userId, user.id))
		.where(eq(apiKey.tokenHash, hashToken(token)))
		.limit(1);

	if (!row) error(401, 'Invalid API key');
	if (!row.approvedAt) error(403, 'Account is awaiting approval');
	if (row.role !== 'admin') error(403, 'API access is limited to admins');

	await db.update(apiKey).set({ lastUsedAt: new Date() }).where(eq(apiKey.id, row.keyId));

	return row;
}
