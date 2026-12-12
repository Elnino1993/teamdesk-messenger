// SPDX-License-Identifier: AGPL-3.0-or-later

let leavingUntil = 0;

/** Called right before the page goes to another site. A history step back would cancel that navigation. */
export function markLeavingPage(): void {
	leavingUntil = Date.now() + 15_000;
}

export function isLeavingPage(): boolean {
	return Date.now() < leavingUntil;
}

// the browser may bring this page back from its cache after the person presses Back
if (typeof window !== 'undefined') {
	window.addEventListener('pageshow', () => {
		leavingUntil = 0;
	});
}
