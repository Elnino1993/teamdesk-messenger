// SPDX-License-Identifier: AGPL-3.0-or-later

import * as ChannelPinsCommands from '@app/features/channel/commands/ChannelPinsCommands';
import ChannelPins from '@app/features/channel/state/ChannelPins';
import {SafeMarkdown} from '@app/features/messaging/components/markdown';
import {MarkdownContext} from '@app/features/messaging/components/markdown/renderers/RendererTypes';
import {goToMessage} from '@app/features/messaging/utils/MessageNavigator';
import {replies} from '@app/features/teamdesk/TeamDeskThreadLink';
import styles from '@app/features/teamdesk/TeamDeskThreadSummary.module.css';
import ChannelThreads from '@app/features/threads/state/ChannelThreads';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect} from 'react';

/** Under the first message of a thread: its outcome (the latest pinned reply) and the number of replies. */
export const TeamDeskThreadSummary: React.FC<{threadId: string}> = observer(({threadId}) => {
	const thread = ChannelThreads.getThread(threadId);
	const hasPins = thread?.lastPinTimestamp != null;
	useEffect(() => {
		if (hasPins && !ChannelPins.isFetched(threadId) && !ChannelPins.getIsLoading(threadId)) {
			void ChannelPinsCommands.fetch(threadId);
		}
	}, [threadId, hasPins]);
	if (!thread) return null;
	const outcome = hasPins
		? [...ChannelPins.getPins(threadId)].sort((a, b) => (a.pinnedAt < b.pinnedAt ? 1 : -1))[0]?.message
		: undefined;
	return (
		<>
			{outcome?.content ? (
				<div className={styles.outcome} data-flx="teamdesk.thread-outcome">
					<button type="button" onClick={() => goToMessage(threadId, outcome.id)}>
						Итог треда
					</button>
					<SafeMarkdown
						content={outcome.content}
						options={{context: MarkdownContext.STANDARD_WITHOUT_JUMBO, channelId: threadId, messageId: outcome.id}}
					/>
				</div>
			) : (
				thread.messageCount > 0 && (
					<p className={styles.hint}>Закрепите ответ в треде, и он станет итогом</p>
				)
			)}
			<div className={styles.count}>{replies(thread.messageCount)}</div>
		</>
	);
});
