import { error, json } from '@sveltejs/kit';
import { and, asc, eq, gte, lte, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import {
	bodyComposition,
	bodyMeasurement,
	glp1Injection,
	glp1Regimen,
	progressPhoto
} from '$lib/server/db/schema';
import { requireApiKeyUser } from '$lib/server/apiKeys';
import { ageOnDate } from '$lib/tracking/compositionCalc';
import { isIsoDate, todayIsoDate } from '$lib/tracking/dates';
import { compositionFields, dosageField, measurementFields } from '$lib/tracking/fields';
import { inferRegimens } from '$lib/tracking/glp1';

const compositionColumns = {
	recordedOn: bodyComposition.recordedOn,
	weight: bodyComposition.weight,
	bmi: bodyComposition.bmi,
	bodyFat: bodyComposition.bodyFat,
	muscleMass: bodyComposition.muscleMass,
	muscleMassPercent: bodyComposition.muscleMassPercent,
	bodyWater: bodyComposition.bodyWater,
	leanBodyMass: bodyComposition.leanBodyMass,
	boneMass: bodyComposition.boneMass,
	protein: bodyComposition.protein,
	visceralFat: bodyComposition.visceralFat,
	bmr: bodyComposition.bmr,
	metabolicAge: bodyComposition.metabolicAge,
	skeletalMuscleRate: bodyComposition.skeletalMuscleRate,
	fatContent: bodyComposition.fatContent,
	subcutaneousFat: bodyComposition.subcutaneousFat
};

const measurementColumns = {
	recordedOn: bodyMeasurement.recordedOn,
	chest: bodyMeasurement.chest,
	stomach: bodyMeasurement.stomach,
	leftArm: bodyMeasurement.leftArm,
	rightArm: bodyMeasurement.rightArm,
	leftLeg: bodyMeasurement.leftLeg,
	rightLeg: bodyMeasurement.rightLeg
};

function readDateParam(url: URL, name: string): string | null {
	const value = url.searchParams.get(name)?.trim() ?? '';
	if (value === '') return null;
	if (!isIsoDate(value)) error(400, `"${name}" must be a YYYY-MM-DD date`);
	return value;
}

function dateRange(column: PgColumn, from: string | null, to: string | null) {
	const filters: SQL[] = [];
	if (from) filters.push(gte(column, from));
	if (to) filters.push(lte(column, to));
	return filters;
}

function change(rows: Array<Record<string, unknown>>, key: string) {
	const values = rows.filter(
		(row): row is Record<string, unknown> & { recordedOn: string } =>
			typeof row[key] === 'number' && typeof row.recordedOn === 'string'
	);
	if (values.length === 0) return null;
	const first = values[0];
	const latest = values[values.length - 1];
	return {
		first: { recordedOn: first.recordedOn, value: first[key] as number },
		latest: { recordedOn: latest.recordedOn, value: latest[key] as number },
		change: Math.round(((latest[key] as number) - (first[key] as number)) * 100) / 100
	};
}

function fieldDefs(fields: ReadonlyArray<{ key: string; label: string; unit: string }>) {
	return Object.fromEntries(fields.map(({ key, label, unit }) => [key, { label, unit }]));
}

export const GET: RequestHandler = async (event) => {
	const owner = await requireApiKeyUser(event);
	const from = readDateParam(event.url, 'from');
	const to = readDateParam(event.url, 'to');
	if (from && to && from > to) error(400, '"from" must be on or before "to"');

	const [composition, measurements, injections, regimens, photoRows] = await Promise.all([
		db
			.select(compositionColumns)
			.from(bodyComposition)
			.where(
				and(
					eq(bodyComposition.userId, owner.userId),
					...dateRange(bodyComposition.recordedOn, from, to)
				)
			)
			.orderBy(asc(bodyComposition.recordedOn)),
		db
			.select(measurementColumns)
			.from(bodyMeasurement)
			.where(
				and(
					eq(bodyMeasurement.userId, owner.userId),
					...dateRange(bodyMeasurement.recordedOn, from, to)
				)
			)
			.orderBy(asc(bodyMeasurement.recordedOn)),
		db
			.select({
				id: glp1Injection.id,
				recordedOn: glp1Injection.recordedOn,
				medication: glp1Injection.medication,
				dosage: glp1Injection.dosage,
				location: glp1Injection.location
			})
			.from(glp1Injection)
			.where(
				and(
					eq(glp1Injection.userId, owner.userId),
					...dateRange(glp1Injection.recordedOn, from, to)
				)
			)
			.orderBy(asc(glp1Injection.recordedOn)),
		db
			.select({ medication: glp1Regimen.medication, startedOn: glp1Regimen.startedOn })
			.from(glp1Regimen)
			.where(eq(glp1Regimen.userId, owner.userId))
			.orderBy(asc(glp1Regimen.startedOn)),
		db
			.select({ recordedOn: progressPhoto.recordedOn, view: progressPhoto.view })
			.from(progressPhoto)
			.where(
				and(
					eq(progressPhoto.userId, owner.userId),
					...dateRange(progressPhoto.recordedOn, from, to)
				)
			)
			.orderBy(asc(progressPhoto.recordedOn))
	]);

	const photoSessions = new Map<string, string[]>();
	for (const photo of photoRows) {
		const views = photoSessions.get(photo.recordedOn) ?? [];
		views.push(photo.view);
		photoSessions.set(photo.recordedOn, views);
	}

	const today = todayIsoDate();

	return json(
		{
			generatedAt: new Date().toISOString(),
			range: { from, to },
			profile: {
				name: owner.name,
				age: owner.birthday ? ageOnDate(owner.birthday, today) : null,
				sex: owner.gender ?? null,
				heightInches: owner.heightInches ?? null,
				targetWeight: owner.targetWeight ?? null
			},
			fields: {
				composition: fieldDefs(compositionFields),
				measurements: fieldDefs(measurementFields),
				glp1: { dosage: { label: dosageField.label, unit: dosageField.unit } }
			},
			summary: {
				compositionEntries: composition.length,
				measurementEntries: measurements.length,
				injections: injections.length,
				photoSessions: photoSessions.size,
				weight: change(composition, 'weight'),
				bodyFat: change(composition, 'bodyFat'),
				muscleMass: change(composition, 'muscleMass'),
				stomach: change(measurements, 'stomach'),
				chest: change(measurements, 'chest')
			},
			composition,
			measurements,
			glp1: {
				regimens: regimens.length > 0 ? regimens : inferRegimens(injections),
				injections
			},
			photos: [...photoSessions].map(([recordedOn, views]) => ({ recordedOn, views }))
		},
		{ headers: { 'Cache-Control': 'private, no-store' } }
	);
};
