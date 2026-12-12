// SPDX-License-Identifier: AGPL-3.0-or-later

import Channels from '@app/features/channel/state/Channels';
import * as ChannelUtils from '@app/features/channel/utils/ChannelUtils';
import {SafeMarkdown} from '@app/features/messaging/components/markdown';
import {MarkdownContext} from '@app/features/messaging/components/markdown/renderers/RendererTypes';
import {goToMessage} from '@app/features/messaging/utils/MessageNavigator';
import Navigation from '@app/features/navigation/state/Navigation';
import * as RecentMentionCommands from '@app/features/notification/commands/RecentMentionCommands';
import MentionFeed from '@app/features/notification/state/MentionFeed';
import ReadStates from '@app/features/read_state/state/ReadStates';
import styles from '@app/features/teamdesk/TeamDeskInbox.module.css';
import {initialsOf} from '@app/features/teamdesk/TeamDeskInitials';
import {listTime} from '@app/features/teamdesk/TeamDeskTime';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect} from 'react';

/** Where I was mentioned, newest first (screen 09). Rows stay after reading, only the mark goes away. */
export const TeamDeskMentionRows: React.FC = observer(() => {
	const {recentMentions, fetched} = MentionFeed;
	useEffect(() => {
		if (!fetched) void RecentMentionCommands.fetch().catch(() => {});
	}, [fetched]);
	if (recentMentions.length === 0) {
		return <p className={styles.empty}>{fetched ? 'Вас пока не упоминали' : 'Загружаю…'}</p>;
	}
	return (
		<>
			{recentMentions.map((message) => {
				const channel = Channels.getChannel(message.channelId);
				if (!channel) return null;
				const name = channel.guildId ? (channel.name ?? '') : ChannelUtils.getDMDisplayName(channel);
				const isNew = ReadStates.getMentionCount(channel.id) > 0;
				return (
					<button
						key={message.id}
						type="button"
						className={styles.row}
						aria-current={Navigation.channelId === channel.id ? 'page' : undefined}
						onClick={() => goToMessage(message.channelId, message.id)}
						data-flx="teamdesk.mention-row"
					>
						<span className={styles.rowAvatar} aria-hidden="true">
							{initialsOf(name)}
						</span>
						<span className={styles.rowText}>
							<b>
								{channel.guildId ? '#' : ''}
								{name}
							</b>
							<span>
								{message.author.displayName}:{' '}
								<SafeMarkdown
									content={message.content}
									options={{
										context: MarkdownContext.RESTRICTED_INLINE_REPLY,
										channelId: channel.id,
										messageId: message.id,
										disableAnimatedEmoji: true,
										disableInteractions: true,
										mentionChannels: message.mentionChannels,
									}}
								/>
							</span>
						</span>
						<span className="td-row-side">
							{listTime(message.timestamp)}
							{isNew && <em className="td-at">@</em>}
						</span>
					</button>
				);
			})}
		</>
	);
});
