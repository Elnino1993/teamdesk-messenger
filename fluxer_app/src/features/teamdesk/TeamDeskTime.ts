// SPDX-License-Identifier: AGPL-3.0-or-later

import {getFormattedTime} from '@app/features/user/utils/DateFormatting';

const DAY = 86_400_000;
const startOfDay = (date: Date): number => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** Time as a person reads it in a list: "16:10" today, "пн" this week, "9 дек" earlier. */
export function listTime(value: number | Date): string {
	const date = new Date(value);
	const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / DAY);
	if (days <= 0) return getFormattedTime(date);
	if (days < 7) return new Intl.DateTimeFormat('ru', {weekday: 'short'}).format(date);
	return new Intl.DateTimeFormat('ru', {
		day: 'numeric',
		month: 'short',
		...(days > 300 ? {year: 'numeric'} : {}),
	})
		.format(date)
		.replace(/\./g, '');
}

/** Day heading inside a chat: "Сегодня", "Вчера", "Понедельник", "9 декабря". */
export function dayLabel(value: number | Date): string {
	const date = new Date(value);
	const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / DAY);
	if (days <= 0) return 'Сегодня';
	if (days === 1) return 'Вчера';
	const text = new Intl.DateTimeFormat(
		'ru',
		days < 7
			? {weekday: 'long'}
			: {day: 'numeric', month: 'long', ...(date.getFullYear() === new Date().getFullYear() ? {} : {year: 'numeric'})},
	).format(date);
	return text[0].toUpperCase() + text.slice(1);
}
