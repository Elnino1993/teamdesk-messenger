// SPDX-License-Identifier: AGPL-3.0-or-later

const cache = new Map<string, string>();

/** "Anna" -> "A", "Anna Kovalenko" -> "AK" */
export function initialsOf(name: string): string {
	const words = name
		.trim()
		.split(/[\s._-]+/)
		.map((word) => Array.from(word).find((char) => /[\p{L}\p{N}]/u.test(char)))
		.filter((char): char is string => char !== undefined);
	return words.slice(0, 2).join('').toLocaleUpperCase();
}

/** A coloured tile with the person's initials, for people without a picture. Null when the name has no letters. */
export function initialsAvatarURL(name: string, color: number): string | null {
	const initials = initialsOf(name);
	if (!initials) return null;
	const key = `${initials}:${color}`;
	const cached = cache.get(key);
	if (cached) return cached;
	// initials are only letters and digits, so they are safe inside the markup
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#${color.toString(16).padStart(6, '0')}"/><text x="40" y="41" fill="#fff" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" font-weight="600" font-size="${initials.length > 1 ? 30 : 34}" text-anchor="middle" dominant-baseline="central">${initials}</text></svg>`;
	const url = `data:image/svg+xml,${encodeURIComponent(svg)}`;
	cache.set(key, url);
	return url;
}
