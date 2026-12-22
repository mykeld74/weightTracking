// Creates (or resets) the public demo account and fills it with entirely
// fictional data, so the dashboard can be screenshotted without exposing any
// real person's measurements.
//
//   pnpm seed:demo --dry-run   # print what it would write, change nothing
//   pnpm seed:demo             # create or reset the demo account
//
// Reads DEMO_PASSWORD from the environment — never hard-code or print it.
// DEMO_EMAIL / DEMO_NAME override the defaults below; the email's local part
// must start with "demo" so this can never be pointed at a real account.
//
// Everything it writes is generated from a fixed seed, so re-running produces
// the same history. The account is always a regular user, never an admin.
import { randomUUID } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { hashPassword } from 'better-auth/crypto';

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl && !dryRun) throw new Error('DATABASE_URL is not set');

const email = (process.env.DEMO_EMAIL ?? 'demo@bodyledger.us').trim().toLowerCase();
const name = (process.env.DEMO_NAME ?? 'Demo User').trim();

if (!/^demo[^@]*@[^@]+\.[^@]+$/.test(email)) {
	throw new Error(
		`Refusing to seed ${email}: DEMO_EMAIL must be an address whose local part starts with "demo".`
	);
}

const password = process.env.DEMO_PASSWORD ?? '';
if (!dryRun) {
	if (!password) {
		throw new Error('DEMO_PASSWORD is not set. Add it to .env (see .env.example), then re-run.');
	}
	if (password.length < 12) {
		throw new Error('DEMO_PASSWORD must be at least 12 characters.');
	}
}

// ---------------------------------------------------------------------------
// Invented profile
// ---------------------------------------------------------------------------

const profile = {
	birthday: '1985-04-12',
	heightInches: 70,
	gender: 'male',
	targetWeight: 185
};

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

const msPerDay = 86_400_000;

function todayIsoDate() {
	const now = new Date();
	return toIso(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

function toIso(year, month, day) {
	return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function isoFromUtc(ms) {
	const date = new Date(ms);
	return toIso(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

function utcFromIso(iso) {
	const [year, month, day] = iso.split('-').map(Number);
	return Date.UTC(year, month - 1, day);
}

// Three years back from today, so the app's default "recent" period (which
// spans the current year and the two before it) is always full.
const endIso = todayIsoDate();
const totalDays = 1095;
const startMs = utcFromIso(endIso) - totalDays * msPerDay;
const startIso = isoFromUtc(startMs);
const dayIso = (offset) => isoFromUtc(startMs + offset * msPerDay);

/** GLP-1 therapy begins a couple of months into the log. */
const glp1StartDay = 62;
/** Medication switch, roughly a year in. */
const switchDay = 437;

// ---------------------------------------------------------------------------
// Deterministic noise
// ---------------------------------------------------------------------------

function mulberry32(seed) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const random = mulberry32(20240104);

/** Roughly normal, in [-1, 1]. */
function jitter() {
	return (random() + random() + random() - 1.5) / 1.5;
}

function roundTo(value, decimals) {
	const factor = 10 ** decimals;
	return Math.round(value * factor) / factor;
}

/** Piecewise-linear interpolation through [day, value] anchors. */
function interpolate(anchors, day) {
	if (day <= anchors[0][0]) return anchors[0][1];
	for (let index = 1; index < anchors.length; index += 1) {
		const [leftDay, leftValue] = anchors[index - 1];
		const [rightDay, rightValue] = anchors[index];
		if (day <= rightDay) {
			const span = rightDay - leftDay || 1;
			const t = (day - leftDay) / span;
			// Ease in and out so phase changes read as a curve, not a kink.
			const eased = t * t * (3 - 2 * t);
			return leftValue + (rightValue - leftValue) * eased;
		}
	}
	return anchors[anchors.length - 1][1];
}

// Losses interrupted by two real plateaus and one small rebound.
const weightAnchors = [
	[0, 258.4],
	[62, 255.8],
	[200, 232.6],
	[262, 231.2],
	[430, 212.4],
	[498, 214.1],
	[544, 211.6],
	[700, 199.3],
	[812, 198.1],
	[1000, 193.2],
	[1095, 191.6]
];

// ---------------------------------------------------------------------------
// Composition
// ---------------------------------------------------------------------------

// Mirrors applyCompositionCalculations in src/lib/tracking/compositionCalc.ts:
// the app overwrites these five columns from the measured values, so the seed
// has to produce the same numbers it would.
const lbsPerKg = 2.2046226218;

function derivedValues({ weight, bodyFat, muscleMass }) {
	const fatContent = roundTo((weight * bodyFat) / 100, 1);
	const leanBodyMass = roundTo(weight - fatContent, 1);
	const muscleMassPercent = roundTo((muscleMass / weight) * 100, 1);
	const bmi = roundTo((weight * 703) / (profile.heightInches * profile.heightInches), 1);
	// Katch–McArdle: the app's preferred path whenever lean mass is known, which
	// it always is here because every entry carries a body fat percentage.
	const bmr = Math.round(370 + 21.6 * (leanBodyMass / lbsPerKg));
	return { bmi, fatContent, leanBodyMass, muscleMassPercent, bmr };
}

const compositionColumns = [
	'weight',
	'bmi',
	'body_fat',
	'muscle_mass',
	'muscle_mass_percent',
	'body_water',
	'lean_body_mass',
	'bone_mass',
	'protein',
	'visceral_fat',
	'bmr',
	'metabolic_age',
	'skeletal_muscle_rate',
	'fat_content',
	'subcutaneous_fat'
];

function buildComposition() {
	const rows = [];
	// Slow random walk on top of the daily jitter, so the line wanders the way
	// a real scale does instead of hugging the trend.
	let drift = 0;

	for (let day = 0; day <= totalDays; day += 1) {
		drift = Math.max(-1.4, Math.min(1.4, drift + jitter() * 0.35));

		const recordedOn = dayIso(day);
		const weekday = new Date(utcFromIso(recordedOn)).getUTCDay();
		// Weighs in most mornings; misses more weekends and the odd weekday.
		const skipChance = weekday === 0 || weekday === 6 ? 0.28 : 0.05;
		if (random() < skipChance) continue;

		const trend = interpolate(weightAnchors, day);
		const weight = roundTo(trend + drift + jitter() * 0.7, 1);

		// Everything else is anchored to where the weight sits in the journey.
		const bodyFat = roundTo(20.4 + (weight - 191.6) * 0.208 + jitter() * 0.35, 1);
		const boneMass = roundTo(7.9 - (258.4 - weight) * 0.0055 + jitter() * 0.08, 1);
		const fatLbs = (weight * bodyFat) / 100;
		const muscleMass = roundTo(weight - fatLbs - boneMass + jitter() * 0.6, 1);
		const bodyWater = roundTo(((weight - fatLbs) * 0.725 * 100) / weight + jitter() * 0.5, 1);
		const protein = roundTo(15.2 + (258.4 - weight) * 0.051 + jitter() * 0.3, 1);
		const visceralFat = roundTo(8 + (weight - 191.6) * 0.105 + jitter() * 0.2, 1);
		const skeletalMuscleRate = roundTo(51.6 - (weight - 191.6) * 0.113 + jitter() * 0.5, 1);
		const subcutaneousFat = roundTo(17.6 + (weight - 191.6) * 0.162 + jitter() * 0.4, 1);
		const metabolicAge = Math.round(38 + (weight - 191.6) * 0.24 + jitter() * 1.2);

		const measured = {
			weight,
			bodyFat,
			muscleMass,
			bodyWater,
			boneMass,
			protein,
			visceralFat,
			skeletalMuscleRate,
			subcutaneousFat,
			metabolicAge
		};
		const derived = derivedValues(measured);

		rows.push({
			recordedOn,
			values: {
				weight: measured.weight,
				bmi: derived.bmi,
				body_fat: measured.bodyFat,
				muscle_mass: measured.muscleMass,
				muscle_mass_percent: derived.muscleMassPercent,
				body_water: measured.bodyWater,
				lean_body_mass: derived.leanBodyMass,
				bone_mass: measured.boneMass,
				protein: measured.protein,
				visceral_fat: measured.visceralFat,
				bmr: derived.bmr,
				metabolic_age: measured.metabolicAge,
				skeletal_muscle_rate: measured.skeletalMuscleRate,
				fat_content: derived.fatContent,
				subcutaneous_fat: measured.subcutaneousFat
			}
		});
	}

	return rows;
}

// ---------------------------------------------------------------------------
// Measurements — tape measure, every other Saturday
// ---------------------------------------------------------------------------

const measurementColumns = ['chest', 'stomach', 'left_arm', 'right_arm', 'left_leg', 'right_leg'];

function buildMeasurements() {
	const rows = [];
	const first = weightAnchors[0][1];
	const last = weightAnchors[weightAnchors.length - 1][1];

	// Start on the first Saturday of the log.
	let day = 0;
	while (new Date(utcFromIso(dayIso(day))).getUTCDay() !== 6) day += 1;

	for (; day <= totalDays; day += 14) {
		const weight = interpolate(weightAnchors, day);
		// 0 at the start of the journey, 1 at the end.
		const progress = (first - weight) / (first - last);

		const taper = (from, to) => roundTo(from + (to - from) * progress + jitter() * 0.2, 1);

		rows.push({
			recordedOn: dayIso(day),
			values: {
				chest: taper(48.5, 41.5),
				stomach: taper(47.2, 34.4),
				left_arm: taper(15.6, 14.4),
				right_arm: taper(15.9, 14.7),
				left_leg: taper(25.4, 23.1),
				right_leg: taper(25.6, 23.3)
			}
		});
	}

	return rows;
}

// ---------------------------------------------------------------------------
// GLP-1 — weekly injections, titrated up, one medication switch
// ---------------------------------------------------------------------------

const injectionSites = [
	'Left abdomen',
	'Right abdomen',
	'Left thigh',
	'Right thigh',
	'Left arm',
	'Right arm'
];

function doseFor(day) {
	if (day < switchDay) {
		const week = Math.floor((day - glp1StartDay) / 7);
		if (week < 4) return { medication: 'Mounjaro', dosage: 2.5 };
		if (week < 12) return { medication: 'Mounjaro', dosage: 5 };
		if (week < 20) return { medication: 'Mounjaro', dosage: 7.5 };
		return { medication: 'Mounjaro', dosage: 10 };
	}
	const week = Math.floor((day - switchDay) / 7);
	if (week < 12) return { medication: 'Zepbound', dosage: 10 };
	return { medication: 'Zepbound', dosage: 12.5 };
}

function buildInjections() {
	const rows = [];
	let index = 0;

	for (let day = glp1StartDay; day <= totalDays; day += 7, index += 1) {
		const { medication, dosage } = doseFor(day);
		rows.push({
			recordedOn: dayIso(day),
			medication,
			dosage,
			location: injectionSites[index % injectionSites.length]
		});
	}

	return rows;
}

function buildRegimens() {
	return [
		{ medication: 'Mounjaro', startedOn: dayIso(glp1StartDay) },
		{ medication: 'Zepbound', startedOn: dayIso(switchDay) }
	];
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

const composition = buildComposition();
const measurements = buildMeasurements();
const injections = buildInjections();
const regimens = buildRegimens();

const weights = composition.map((row) => row.values.weight);
const doseChanges = injections.filter((entry, index) => {
	const previous = injections[index - 1];
	return !previous || previous.medication !== entry.medication || previous.dosage !== entry.dosage;
});

console.log(`Demo account: ${name} <${email}> (role: user)`);
console.log(
	`  profile:      ${profile.heightInches}in, born ${profile.birthday}, ${profile.gender}`
);
console.log(`  goal weight:  ${profile.targetWeight} lbs`);
console.log(`  date range:   ${startIso} → ${endIso}`);
console.log('');
console.log(`  body_composition  ${composition.length} rows`);
console.log(
	`                    weight ${weights[0].toFixed(1)} → ${weights[weights.length - 1].toFixed(1)} lbs` +
		` (low ${Math.min(...weights).toFixed(1)}, high ${Math.max(...weights).toFixed(1)})`
);
console.log(`  body_measurement  ${measurements.length} rows`);
console.log(`  glp1_injection    ${injections.length} rows, ${doseChanges.length} dose changes`);
for (const change of doseChanges) {
	console.log(`                    ${change.recordedOn}  ${change.medication} ${change.dosage} mg`);
}
console.log(`  glp1_regimen      ${regimens.length} rows`);
console.log(`  progress_photo    0 rows (photos stay empty)`);
console.log('');

if (dryRun) {
	console.log('--dry-run: nothing was written.');
	process.exit(0);
}

// ---------------------------------------------------------------------------
// Write
// ---------------------------------------------------------------------------

const sql = neon(databaseUrl);

const [existing] = await sql`
	SELECT id, name, email, role
	FROM "user"
	WHERE lower(email) = ${email}
`;

if (existing && existing.role === 'admin') {
	console.error(`${existing.email} is an admin account. Refusing to touch it.`);
	process.exit(1);
}

const userId = existing?.id ?? randomUUID();
const passwordHash = await hashPassword(password);

if (existing) {
	await sql`
		UPDATE "user"
		SET name = ${name},
		    role = 'user',
		    approved_at = COALESCE(approved_at, now()),
		    email_verified = true,
		    birthday = ${profile.birthday},
		    height_inches = ${profile.heightInches},
		    gender = ${profile.gender},
		    target_weight = ${profile.targetWeight},
		    updated_at = now()
		WHERE id = ${userId}
	`;
	console.log(`Reset existing account ${email}.`);
} else {
	await sql`
		INSERT INTO "user" (
			id, name, email, email_verified, role, approved_at,
			birthday, height_inches, gender, target_weight, created_at, updated_at
		)
		VALUES (
			${userId}, ${name}, ${email}, true, 'user', now(),
			${profile.birthday}, ${profile.heightInches}, ${profile.gender},
			${profile.targetWeight}, now(), now()
		)
	`;
	console.log(`Created account ${email}.`);
}

const [credential] = await sql`
	SELECT id FROM account
	WHERE user_id = ${userId} AND provider_id = 'credential'
`;

if (credential) {
	await sql`
		UPDATE account
		SET password = ${passwordHash}, updated_at = now()
		WHERE id = ${credential.id}
	`;
} else {
	await sql`
		INSERT INTO account (
			id, account_id, provider_id, user_id, password, created_at, updated_at
		)
		VALUES (${randomUUID()}, ${userId}, 'credential', ${userId}, ${passwordHash}, now(), now())
	`;
}
console.log('Password set from DEMO_PASSWORD.');

// Replace the data wholesale so a re-run is a clean reset.
await sql`DELETE FROM body_composition WHERE user_id = ${userId}`;
await sql`DELETE FROM body_measurement WHERE user_id = ${userId}`;
await sql`DELETE FROM glp1_injection WHERE user_id = ${userId}`;
await sql`DELETE FROM glp1_regimen WHERE user_id = ${userId}`;
await sql`DELETE FROM progress_photo WHERE user_id = ${userId}`;

function chunk(items, size) {
	const groups = [];
	for (let index = 0; index < items.length; index += size) {
		groups.push(items.slice(index, index + size));
	}
	return groups;
}

async function insertMetricRows(table, columns, rows) {
	const allColumns = ['id', 'user_id', 'recorded_on', ...columns];

	for (const batch of chunk(rows, 60)) {
		const placeholders = batch
			.map((_, rowIndex) => {
				const offset = rowIndex * allColumns.length;
				return `(${allColumns.map((__, colIndex) => `$${offset + colIndex + 1}`).join(', ')})`;
			})
			.join(', ');

		const params = batch.flatMap((row) => [
			randomUUID(),
			userId,
			row.recordedOn,
			...columns.map((column) => row.values[column])
		]);

		await sql.query(
			`INSERT INTO ${table} (${allColumns.map((column) => `"${column}"`).join(', ')})
			 VALUES ${placeholders}`,
			params
		);
	}
}

await insertMetricRows('body_composition', compositionColumns, composition);
await insertMetricRows('body_measurement', measurementColumns, measurements);

for (const batch of chunk(injections, 60)) {
	const placeholders = batch
		.map((_, rowIndex) => {
			const offset = rowIndex * 6;
			return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6})`;
		})
		.join(', ');

	const params = batch.flatMap((entry) => [
		randomUUID(),
		userId,
		entry.recordedOn,
		entry.medication,
		entry.dosage,
		entry.location
	]);

	await sql.query(
		`INSERT INTO glp1_injection (id, user_id, recorded_on, medication, dosage, location)
		 VALUES ${placeholders}`,
		params
	);
}

for (const regimen of regimens) {
	await sql`
		INSERT INTO glp1_regimen (id, user_id, medication, started_on)
		VALUES (${randomUUID()}, ${userId}, ${regimen.medication}, ${regimen.startedOn})
	`;
}

const [counts] = await sql`
	SELECT
		(SELECT count(*)::int FROM body_composition WHERE user_id = ${userId}) AS composition,
		(SELECT count(*)::int FROM body_measurement WHERE user_id = ${userId}) AS measurements,
		(SELECT count(*)::int FROM glp1_injection WHERE user_id = ${userId}) AS injections,
		(SELECT count(*)::int FROM glp1_regimen WHERE user_id = ${userId}) AS regimens,
		(SELECT count(*)::int FROM progress_photo WHERE user_id = ${userId}) AS photos
`;

console.log('');
console.log('Wrote:');
console.log(`  body_composition  ${counts.composition}`);
console.log(`  body_measurement  ${counts.measurements}`);
console.log(`  glp1_injection    ${counts.injections}`);
console.log(`  glp1_regimen      ${counts.regimens}`);
console.log(`  progress_photo    ${counts.photos}`);
console.log('');
console.log(`Sign in at /login as ${email} with DEMO_PASSWORD.`);
