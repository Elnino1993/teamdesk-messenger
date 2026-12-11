// SPDX-License-Identifier: AGPL-3.0-or-later

import type {Channel} from '@app/features/channel/models/Channel';
import ReadStates from '@app/features/read_state/state/ReadStates';
import styles from '@app/features/teamdesk/TeamDeskDmFilters.module.css';
import {observer} from 'mobx-react-lite';
import type React from 'react';

export type TeamDeskDmFilter = 'all' | 'unread' | 'mentions';

function matches(channel: Channel, filter: TeamDeskDmFilter): boolean {
	if (filter === 'unread') return ReadStates.hasUnread(channel.id);
	if (filter === 'mentions') return ReadStates.getMentionCount(channel.id) > 0;
	return true;
}

export function filterDmChannels<T extends Channel>(channels: Array<T>, filter: TeamDeskDmFilter): Array<T> {
	return filter === 'all' ? channels : channels.filter((c) => matches(c, filter));
}

export function countDmChannels(channels: ReadonlyArray<Channel>, filter: TeamDeskDmFilter): number {
	return channels.filter((c) => matches(c, filter)).length;
}

const OPTIONS: ReadonlyArray<{value: TeamDeskDmFilter; label: string}> = [
	{value: 'all', label: 'Все'},
	{value: 'unread', label: 'Непрочитанные'},
	{value: 'mentions', label: 'Упоминания'},
];

/** Inbox-style filters above the chat list, like Beeper. */
export const TeamDeskDmFilters: React.FC<{
	value: TeamDeskDmFilter;
	onChange: (value: TeamDeskDmFilter) => void;
	unreadCount: number;
	mentionCount: number;
}> = observer(({value, onChange, unreadCount, mentionCount}) => (
	<div className={styles.row} role="tablist" aria-label="Фильтр чатов" data-flx="teamdesk.dm-filters">
		{OPTIONS.map((option) => {
			const count = option.value === 'unread' ? unreadCount : option.value === 'mentions' ? mentionCount : 0;
			const selected = option.value === value;
			return (
				<button
					key={option.value}
					type="button"
					role="tab"
					aria-selected={selected}
					className={selected ? `${styles.chip} ${styles.on}` : styles.chip}
					onClick={() => onChange(option.value)}
					data-flx="teamdesk.dm-filters.chip"
				>
					{option.label}
					{count > 0 && <span className={option.value === 'mentions' ? `${styles.count} ${styles.at}` : styles.count}>{count}</span>}
				</button>
			);
		})}
	</div>
));
