// SPDX-License-Identifier: AGPL-3.0-or-later

import type {Channel} from '@app/features/channel/models/Channel';
import Channels from '@app/features/channel/state/Channels';
import Navigation from '@app/features/navigation/state/Navigation';
import ReadStates from '@app/features/read_state/state/ReadStates';
import styles from '@app/features/teamdesk/TeamDeskInbox.module.css';
import {replies} from '@app/features/teamdesk/TeamDeskThreadLink';
import {openThread} from '@app/features/threads/commands/ThreadNavigation';
import {observer} from 'mobx-react-lite';
import type React from 'react';

/** Threads I take part in, newest first (screen 10). */
export const TeamDeskThreadRows: React.FC<{threads: ReadonlyArray<Channel>}> = observer(({threads}) => (
	<>
		{[...threads]
			.sort((a, b) => ((a.lastMessageId ?? a.id).padStart(20, '0') < (b.lastMessageId ?? b.id).padStart(20, '0') ? 1 : -1))
			.map((thread) => {
				const open = Navigation.threadId === thread.id;
				const unread = ReadStates.hasUnread(thread.id) ? ReadStates.getUnreadCount(thread.id) : 0;
				return (
					<button
						key={thread.id}
						type="button"
						className={styles.thread}
						aria-current={open ? 'page' : undefined}
						onClick={() => openThread(thread)}
					>
						<b>{thread.name}</b>
						<span>
							#{Channels.getChannel(thread.parentId ?? '')?.name ?? ''} · {replies(thread.messageCount)}
						</span>
						{unread > 0 && !open && <em>{unread}</em>}
					</button>
				);
			})}
	</>
));
