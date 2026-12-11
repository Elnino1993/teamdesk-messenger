// SPDX-License-Identifier: AGPL-3.0-or-later
// TeamDesk: five colour schemes on top of Fluxer's dark/light base themes.
// The choice is kept per device in localStorage and applied as html[data-td-palette].

export const TEAMDESK_PALETTES = ['midnight', 'royal', 'ink', 'warm', 'light'] as const;
export type TeamDeskPalette = (typeof TEAMDESK_PALETTES)[number];

const STORAGE_KEY = 'td_palette';
const DEFAULT_PALETTE: TeamDeskPalette = 'midnight';

export const PALETTE_INFO: Record<TeamDeskPalette, {label: string; base: 'dark' | 'light'; swatch: [string, string]}> = {
	midnight: {label: 'Полночь', base: 'dark', swatch: ['#0b0c10', '#2547f4']},
	royal: {label: 'Королевский', base: 'dark', swatch: ['#0a1a44', '#3d6bff']},
	ink: {label: 'Чернильный', base: 'dark', swatch: ['#0e1621', '#1d4ed8']},
	warm: {label: 'Тёплый графит', base: 'dark', swatch: ['#141210', '#2c5cff']},
	light: {label: 'Светлый', base: 'light', swatch: ['#f3f5fa', '#1d4ed8']},
};

function isPalette(value: unknown): value is TeamDeskPalette {
	return typeof value === 'string' && (TEAMDESK_PALETTES as ReadonlyArray<string>).includes(value);
}

export function getStoredPalette(): TeamDeskPalette {
	try {
		const value = window.localStorage.getItem(STORAGE_KEY);
		return isPalette(value) ? value : DEFAULT_PALETTE;
	} catch {
		return DEFAULT_PALETTE;
	}
}

export function applyPalette(palette: TeamDeskPalette): void {
	document.documentElement.setAttribute('data-td-palette', palette);
}

export function setPalette(palette: TeamDeskPalette): void {
	try {
		window.localStorage.setItem(STORAGE_KEY, palette);
	} catch {
		// storage blocked: still apply for this session
	}
	applyPalette(palette);
}

export function applyStoredPalette(): void {
	applyPalette(getStoredPalette());
}
