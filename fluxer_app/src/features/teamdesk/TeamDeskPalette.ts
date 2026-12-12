// SPDX-License-Identifier: AGPL-3.0-or-later
// TeamDesk: five colour schemes on top of Fluxer's dark/light base themes.
// The choice is kept per device in localStorage and applied as html[data-td-palette].

import {getProtectedLocalStorage} from '@app/features/platform/state/ProtectedWebStorage';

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
		const value = getProtectedLocalStorage()?.getItem(STORAGE_KEY);
		return isPalette(value) ? value : DEFAULT_PALETTE;
	} catch {
		return DEFAULT_PALETTE;
	}
}

/** What is on screen now, which can differ from the saved choice when the base theme changed elsewhere. */
export function getActivePalette(): TeamDeskPalette {
	const value = document.documentElement.getAttribute('data-td-palette');
	return isPalette(value) ? value : getStoredPalette();
}

export function applyPalette(palette: TeamDeskPalette): void {
	document.documentElement.setAttribute('data-td-palette', palette);
}

export function setPalette(palette: TeamDeskPalette): void {
	try {
		getProtectedLocalStorage()?.setItem(STORAGE_KEY, palette);
	} catch {
		// storage blocked: still apply for this session
	}
	applyPalette(palette);
}

/** The scheme that fits the base theme: a dark scheme over the light theme would mix both. */
function fitToBase(palette: TeamDeskPalette): TeamDeskPalette {
	const {classList} = document.documentElement;
	if (classList.contains('theme-light')) return 'light';
	if (classList.contains('theme-dark') && palette === 'light') return DEFAULT_PALETTE;
	return palette;
}

/** Applies the saved scheme and keeps it in step when the base theme changes (settings, sync, system). */
export function applyStoredPalette(): void {
	const apply = () => {
		const next = fitToBase(getStoredPalette());
		if (document.documentElement.getAttribute('data-td-palette') !== next) applyPalette(next);
	};
	apply();
	new MutationObserver(apply).observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
}
