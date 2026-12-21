import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireApiKeyUser } from '$lib/server/apiKeys';
import {
	buildReview,
	parseReviewDate,
	ReviewInputError,
	type ReviewOwner
} from '$lib/server/review';

/**
 * Remote MCP endpoint (Streamable HTTP, JSON responses only) so Claude on the
 * web/phone/desktop can call the read-only review data as a custom connector.
 *
 * Auth is the same personal API key as /api/review, accepted two ways:
 *   - `Authorization: Bearer bl_...` on POST /mcp
 *   - the key as the last path segment: POST /mcp/bl_...
 * The second exists because connector UIs generally can't send custom headers.
 * Treat that URL as a secret; revoke the key on the Profile page if it leaks.
 */

const DEFAULT_MAX_POINTS = 120;

const tool = {
	name: 'get_weight_review',
	description:
		"Fetch the user's weight tracker data for review: body composition, measurements, GLP-1 injections/regimens, and progress photo dates, with first/latest/change summaries. Optionally limit to a date range.",
	inputSchema: {
		type: 'object',
		properties: {
			from: { type: 'string', description: 'Start date, YYYY-MM-DD (inclusive). Optional.' },
			to: { type: 'string', description: 'End date, YYYY-MM-DD (inclusive). Optional.' },
			max_points: {
				type: 'integer',
				minimum: 2,
				description: `Max body-composition rows to return (evenly sampled, first and last always kept). Default ${DEFAULT_MAX_POINTS}. The summary always covers every entry. Use a narrower from/to for full detail.`
			}
		},
		additionalProperties: false
	},
	annotations: { readOnlyHint: true, openWorldHint: false }
};

type RpcRequest = {
	jsonrpc?: string;
	id?: string | number | null;
	method?: string;
	params?: Record<string, unknown>;
};

const noStore = { 'Cache-Control': 'private, no-store' };

async function callTool(owner: ReviewOwner, args: Record<string, unknown>) {
	try {
		const maxPoints =
			typeof args.max_points === 'number' && Number.isInteger(args.max_points)
				? args.max_points
				: DEFAULT_MAX_POINTS;
		const review = await buildReview(owner, {
			from: parseReviewDate(args.from, 'from'),
			to: parseReviewDate(args.to, 'to'),
			maxPoints
		});
		return { content: [{ type: 'text', text: JSON.stringify(review) }] };
	} catch (err) {
		if (err instanceof ReviewInputError) {
			return { isError: true, content: [{ type: 'text', text: err.message }] };
		}
		throw err;
	}
}

/** Returns a JSON-RPC response object, or null for notifications. */
async function handle(owner: ReviewOwner, msg: RpcRequest) {
	const { id, method, params } = msg;
	if (id === undefined || id === null) return null; // notification: nothing to answer

	const ok = (result: unknown) => ({ jsonrpc: '2.0', id, result });
	const fail = (code: number, message: string) => ({
		jsonrpc: '2.0',
		id,
		error: { code, message }
	});

	switch (method) {
		case 'initialize':
			return ok({
				protocolVersion:
					typeof params?.protocolVersion === 'string' ? params.protocolVersion : '2025-06-18',
				capabilities: { tools: {} },
				serverInfo: { name: 'weight-tracker-review', version: '1.0.0' }
			});
		case 'ping':
			return ok({});
		case 'tools/list':
			return ok({ tools: [tool] });
		case 'tools/call': {
			if (params?.name !== tool.name) return fail(-32602, `Unknown tool: ${String(params?.name)}`);
			const args =
				params.arguments && typeof params.arguments === 'object'
					? (params.arguments as Record<string, unknown>)
					: {};
			try {
				return ok(await callTool(owner, args));
			} catch (err) {
				console.error('mcp tools/call failed', err);
				return ok({ isError: true, content: [{ type: 'text', text: 'Internal error' }] });
			}
		}
		default:
			return fail(-32601, `Method not found: ${method}`);
	}
}

export const POST: RequestHandler = async (event) => {
	const owner = await requireApiKeyUser(event, event.params.token);

	let body: unknown;
	try {
		body = await event.request.json();
	} catch {
		return json(
			{ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } },
			{ status: 400, headers: noStore }
		);
	}

	const isBatch = Array.isArray(body);
	const messages = (isBatch ? body : [body]) as RpcRequest[];
	if (messages.length === 0 || messages.some((m) => !m || typeof m !== 'object')) {
		return json(
			{ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } },
			{ status: 400, headers: noStore }
		);
	}

	const responses = (await Promise.all(messages.map((m) => handle(owner, m)))).filter(
		(r) => r !== null
	);

	// Only notifications/responses were sent: acknowledge with no body.
	if (responses.length === 0) return new Response(null, { status: 202, headers: noStore });

	return json(isBatch ? responses : responses[0], { headers: noStore });
};

// No server-initiated SSE stream and no sessions to terminate.
const methodNotAllowed: RequestHandler = () =>
	new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });

export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;
