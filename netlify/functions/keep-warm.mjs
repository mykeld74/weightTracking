/**
 * Requests a page every few minutes so the server function is less likely to be
 * starting from idle when a person arrives. The signed-out login page does not
 * query the database, so this does not wake it.
 */
export default async () => {
	const origin = process.env.URL;
	if (!origin) return;

	const response = await fetch(new URL('/login', origin));
	if (!response.ok) console.warn(`keep-warm: /login returned ${response.status}`);
};

export const config = { schedule: '*/5 * * * *' };
