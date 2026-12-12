// SPDX-License-Identifier: AGPL-3.0-or-later

import {getProtectedLocalStorage} from '@app/features/platform/state/ProtectedWebStorage';
import {makeAutoObservable} from 'mobx';

export type TeamDeskNotify = 'important' | 'all' | 'none';

interface Prefs {
	notify: TeamDeskNotify;
	sendOnEnter: boolean;
	shareTyping: boolean;
	taskCards: boolean;
	followSystem: boolean;
}

const KEY = 'td_prefs';
const DEFAULTS: Prefs = {notify: 'important', sendOnEnter: true, shareTyping: true, taskCards: true, followSystem: false};

function read(): Prefs {
	try {
		const saved: unknown = JSON.parse(getProtectedLocalStorage()?.getItem(KEY) ?? '{}');
		const value = {...DEFAULTS, ...(saved as Partial<Prefs>)};
		return ['important', 'all', 'none'].includes(value.notify) ? value : {...value, notify: DEFAULTS.notify};
	} catch {
		return DEFAULTS;
	}
}

/** Choices that exist only in TeamDesk Messenger. Kept per device. */
class TeamDeskPrefs {
	values: Prefs = read();

	constructor() {
		makeAutoObservable(this, {}, {autoBind: true});
	}

	set(patch: Partial<Prefs>): void {
		this.values = {...this.values, ...patch};
		try {
			getProtectedLocalStorage()?.setItem(KEY, JSON.stringify(this.values));
		} catch {
			// storage blocked: the choice lasts until reload
		}
	}
}

export default new TeamDeskPrefs();
