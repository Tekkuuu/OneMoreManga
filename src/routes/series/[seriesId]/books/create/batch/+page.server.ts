import { db } from '#lib/server/db/index.js';
import { book, series } from '#lib/server/db/schema.js';
import { eq, and, desc } from 'drizzle-orm';
import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { logger } from '#lib/server/logger.js';

export const load: PageServerLoad = async ({ params, locals }) => {
	if (!locals.user) {
		throw redirect(302, '/login');
	}

	const seriesInfo = (
		await db
			.select()
			.from(series)
			.where(and(eq(series.id, params.seriesId), eq(series.userId, locals.user.id)))
			.limit(1)
	)[0];

	if (!seriesInfo) {
		logger.warn(
			{ userId: locals.user.id, seriesId: params.seriesId },
			'Series not found for batch book creation'
		);
		error(404, 'Series not found');
	}

	const [latest] = await db
		.select({
			volumeNumber: book.volumeNumber,
			isbn: book.isbn,
			paidPrice: book.paidPrice,
			originalPrice: book.originalPrice,
			currencyCode: book.currencyCode,
			status: book.status,
			readStatus: book.readStatus
		})
		.from(book)
		.where(and(eq(book.userId, locals.user.id), eq(book.seriesId, seriesInfo.id)))
		.orderBy(desc(book.volumeNumber))
		.limit(1);

	if (latest) {
		latest.volumeNumber += 1;
	}

	return { seriesInfo, nextVolume: latest ?? null };
};
