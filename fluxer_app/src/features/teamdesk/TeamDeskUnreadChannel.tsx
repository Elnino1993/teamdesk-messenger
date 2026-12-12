// SPDX-License-Identifier: AGPL-3.0-or-later

import type {Channel} from '@app/features/channel/models/Channel';
import type {Guild} from '@app/features/guild/models/Guild';
import {SafeMarkdown} from '@app/features/messaging/components/markdown';
import {MarkdownContext} from '@app/features/messaging/components/markdown/renderers/RendererTypes';
import Messages from '@app/features/messaging/state/MessagingMessages';
import * as NavigationCommands from '@app/features/navigation/commands/NavigationCommands';
import ReadStates from '@app/features/read_state/state/ReadStates';
import styles from '@app/features/teamdesk/TeamDeskInbox.module.css';
import {initialsOf} from '@app/features/teamdesk/TeamDeskInitials';
import * as NicknameUtils from '@app/features/user/utils/NicknameUtils';
import {formatShortRelativeTime} from '@app/features/ui/utils/ShortRelativeTimeLabels';
import {extractTimestamp} from '@fluxer/snowflake/src/SnowflakeUtils';
import {useLingui} from '@lingui/react/macro';
import {observer} from 'mobx-react-lite';
import type React from 'react';

/** A channel with unread messages, shown among the unread chats with its latest message. */
export const TeamDeskUnreadChannel: React.FC<{guild: Guild; channel: Channel}> = observer(({guild, channel}) => {
	const {i18n} = useLingui();
	const last = Messages.getCachedMessages(channel.id)?.newest();
	const mentions = ReadStates.getMentionCount(channel.id);
	const unread = ReadStates.getUnreadCount(channel.id);
	const name = channel.name ?? '';
	return (
		<button
			type="button"
			className={styles.row}
			onClick={() => NavigationCommands.selectChannel(guild.id, channel.id)}
			data-flx="teamdesk.unread-channel"
		>
			<span className={styles.rowAvatar} aria-hidden="true">
				{initialsOf(name)}
			</span>
			<span className={styles.rowText}>
				<b>#{name}</b>
				{last && (last.content || last.attachments.length > 0) && (
					<span>
						{NicknameUtils.getNickname(last.author, guild.id, channel.id)}:{' '}
						{last.content ? (
							<SafeMarkdown
								content={last.content}
								options={{
									context: MarkdownContext.RESTRICTED_INLINE_REPLY,
									channelId: channel.id,
									messageId: last.id,
									disableAnimatedEmoji: true,
									disableInteractions: true,
									mentionChannels: last.mentionChannels,
								}}
							/>
						) : (
							'📎'
						)}
					</span>
				)}
			</span>
			<span className="td-row-side">
				{channel.lastMessageId && formatShortRelativeTime(i18n, extractTimestamp(channel.lastMessageId), '1m')}
				{mentions > 0 ? <em className="td-at">@</em> : <em>{unread || '•'}</em>}
			</span>
		</button>
	);
});
