// SPDX-License-Identifier: AGPL-3.0-or-later

import type {Message} from '@app/features/messaging/models/MessagingMessage';
import Messages from '@app/features/messaging/state/MessagingMessages';
import styles from '@app/features/teamdesk/TeamDeskThreadLink.module.css';
import {openThreadFromEvent, preventShiftSelection} from '@app/features/threads/commands/ThreadNavigation';
import {ThreadContextMenu} from '@app/features/threads/components/ThreadContextMenu';
import ChannelThreads from '@app/features/threads/state/ChannelThreads';
import ThreadGuilds from '@app/features/threads/state/ThreadGuilds';
import * as ContextMenuCommands from '@app/features/ui/commands/ContextMenuCommands';
import {Avatar} from '@app/features/ui/components/Avatar';
import type {User} from '@app/features/user/models/User';
import Users from '@app/features/user/state/Users';
import * as DateUtils from '@app/features/user/utils/DateFormatting';
import {extractTimestamp} from '@fluxer/snowflake/src/SnowflakeUtils';
import {observer} from 'mobx-react-lite';
import type React from 'react';

export function replies(count: number): string {
	const ten = count % 10;
	const teen = count % 100 >= 11 && count % 100 <= 14;
	if (ten === 1 && !teen) return `${count} ответ`;
	if (ten >= 2 && ten <= 4 && !teen) return `${count} ответа`;
	return `${count} ответов`;
}

/** "12 ответов, последний 16:44" at the foot of a message that has a thread. */
export const TeamDeskThreadLink: React.FC<{message: Message}> = observer(({message}) => {
	if (!ThreadGuilds.anyActive) return null;
	const thread = ChannelThreads.getThread(message.id);
	if (!thread || thread.parentId !== message.channelId || !ThreadGuilds.isActive(thread.guildId)) return null;
	const people = new Map<string, User>();
	const last = thread.lastMessageId ? Messages.getMessage(thread.id, thread.lastMessageId) : undefined;
	if (last) people.set(last.author.id, last.author);
	const owner = thread.ownerId ? Users.getUser(thread.ownerId) : undefined;
	if (owner) people.set(owner.id, owner);
	return (
		<button
			type="button"
			className={styles.link}
			title={thread.name ?? undefined}
			onMouseDown={preventShiftSelection}
			onClick={(event) => openThreadFromEvent(thread, event)}
			onContextMenu={(event) =>
				ContextMenuCommands.openFromEvent(event, ({onClose}) => <ThreadContextMenu thread={thread} onClose={onClose} />)
			}
			data-flx="teamdesk.thread-link"
		>
			<span className={styles.faces} aria-hidden="true">
				{[...people.values()].slice(0, 3).map((user) => (
					<Avatar key={user.id} user={user} size={18} />
				))}
			</span>
			{replies(thread.messageCount)}
			{thread.lastMessageId && (
				<small>последний {DateUtils.getFormattedTime(new Date(extractTimestamp(thread.lastMessageId)))}</small>
			)}
		</button>
	);
});
