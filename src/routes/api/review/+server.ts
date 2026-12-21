import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireApiKeyUser } from '$lib/server/apiKeys';
import { buildReview, parseReviewDate, ReviewInputError } from '$lib/server/review';

export const GET: RequestHandler = async (event) => {
	const owner = await requireApiKeyUser(event);

	try {
		const review = await buildReview(owner, {
			from: parseReviewDate(event.url.searchParams.get('from'), 'from'),
			to: parseReviewDate(event.url.searchParams.get('to'), 'to')
		});
		return json(review, { headers: { 'Cache-Control': 'private, no-store' } });
	} catch (err) {
		if (err instanceof ReviewInputError) error(400, err.message);
		throw err;
	}
};
