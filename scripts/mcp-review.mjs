#!/usr/bin/env node
// Minimal MCP server (stdio, newline-delimited JSON-RPC) that exposes the
// weight tracker's read-only /api/review endpoint to Claude.
//
// Env:
//   WEIGHT_TRACKER_URL      Base URL, e.g. https://weight.example.com  (required)
//   WEIGHT_TRACKER_API_KEY  Key created on the Profile page (bl_...)    (required)

import { createInterface } from 'node:readline';

const baseUrl = (process.env.WEIGHT_TRACKER_URL ?? '').replace(/\/+$/, '');
const apiKey = process.env.WEIGHT_TRACKER_API_KEY ?? '';
const isoDate = /^\d{4}-\d{2}-\d{2}$/;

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
				description:
					'Max body-composition rows to return (evenly sampled, first and last always kept). Default 120. The summary always covers every entry. Use a narrower from/to for full detail.'
			}
		},
		additionalProperties: false
	}
};

function send(message) {
	process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
}

function stripNulls(row) {
	return Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null && v !== undefined));
}

function thin(rows, max) {
	const slim = rows.map(stripNulls);
	if (slim.length <= max) return slim;
	const out = [];
	for (let i = 0; i < max; i++) out.push(slim[Math.round((i * (slim.length - 1)) / (max - 1))]);
	return out;
}

async function callTool(args = {}) {
	if (!baseUrl || !apiKey) {
		throw new Error('WEIGHT_TRACKER_URL and WEIGHT_TRACKER_API_KEY must be set for this server.');
	}
	const url = new URL(`${baseUrl}/api/review`);
	for (const key of ['from', 'to']) {
		const value = args[key];
		if (value === undefined || value === '') continue;
		if (typeof value !== 'string' || !isoDate.test(value)) {
			throw new Error(`"${key}" must be a YYYY-MM-DD date`);
		}
		url.searchParams.set(key, value);
	}
	const res = await fetch(url, {
		headers: { authorization: `Bearer ${apiKey}`, accept: 'application/json' }
	});
	const body = await res.text();
	if (!res.ok) throw new Error(`Weight tracker returned ${res.status}: ${body.slice(0, 500)}`);
	let data;
	try {
		data = JSON.parse(body);
	} catch {
		return body;
	}
	const max = Number.isInteger(args.max_points) && args.max_points >= 2 ? args.max_points : 120;
	if (Array.isArray(data.composition)) {
		const total = data.composition.length;
		data.composition = thin(data.composition, max);
		if (data.composition.length < total) {
			data.compositionNote = `Showing ${data.composition.length} of ${total} entries, evenly sampled. Summary covers all entries.`;
		}
	}
	return JSON.stringify(data);
}

async function handle(msg) {
	const { id, method, params } = msg;
	const isRequest = id !== undefined && id !== null;

	switch (method) {
		case 'initialize':
			return send({
				id,
				result: {
					protocolVersion: params?.protocolVersion ?? '2025-06-18',
					capabilities: { tools: {} },
					serverInfo: { name: 'weight-tracker-review', version: '1.0.0' }
				}
			});
		case 'ping':
			return send({ id, result: {} });
		case 'tools/list':
			return send({ id, result: { tools: [tool] } });
		case 'tools/call': {
			if (params?.name !== tool.name) {
				return send({ id, error: { code: -32602, message: `Unknown tool: ${params?.name}` } });
			}
			try {
				const text = await callTool(params.arguments);
				return send({ id, result: { content: [{ type: 'text', text }] } });
			} catch (err) {
				return send({
					id,
					result: { isError: true, content: [{ type: 'text', text: String(err.message ?? err) }] }
				});
			}
		}
		default:
			if (isRequest) send({ id, error: { code: -32601, message: `Method not found: ${method}` } });
	}
}

createInterface({ input: process.stdin }).on('line', (line) => {
	if (!line.trim()) return;
	let msg;
	try {
		msg = JSON.parse(line);
	} catch {
		return send({ id: null, error: { code: -32700, message: 'Parse error' } });
	}
	handle(msg).catch((err) =>
		send({ id: msg.id ?? null, error: { code: -32603, message: String(err.message ?? err) } })
	);
});
