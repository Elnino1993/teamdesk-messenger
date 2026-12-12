// SPDX-License-Identifier: AGPL-3.0-or-later

import GatewaySessions from '@app/features/gateway/transport/GatewaySessionPool';
import * as ChannelPinsCommands from '@app/features/channel/commands/ChannelPinsCommands';
import type {Channel} from '@app/features/channel/models/Channel';
import ChannelPins from '@app/features/channel/state/ChannelPins';
import {goToMessage} from '@app/features/messaging/utils/MessageNavigator';
import styles from '@app/features/teamdesk/TeamDeskPinnedBar.module.css';
import {PushPinIcon} from '@phosphor-icons/react';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect} from 'react';

/** Connection lost: said once, right under the header, until it is back. */
export const OfflineBar: React.FC = observer(() =>
	GatewaySessions.foregroundConnection.isConnectionInterrupted ? (
		<div className={styles.offline} role="status" data-flx="teamdesk.offline-bar">
			Нет связи. Подключаемся снова…
		</div>
	) : null,
);

export const TeamDeskPinnedBar: React.FC<{channel: Channel | null | undefined}> = ({channel}) => (
	<>
		<OfflineBar />
		<PinnedMessage channel={channel?.isThread() ? null : channel} />
	</>
);

/** The latest pinned message as a strip under the channel header; click jumps to it. */
const PinnedMessage: React.FC<{channel: Channel | null | undefined}> = observer(({channel}) => {
	const channelId = channel?.id ?? null;
	const hasPins = channel?.lastPinTimestamp != null;
	useEffect(() => {
		if (!channelId || !hasPins) return;
		if (!ChannelPins.isFetched(channelId) && !ChannelPins.getIsLoading(channelId)) {
			void ChannelPinsCommands.fetch(channelId);
		}
	}, [channelId, hasPins]);
	if (!channelId || !hasPins) return null;
	const pins = ChannelPins.getPins(channelId);
	const latest = [...pins].sort((a, b) => (a.pinnedAt < b.pinnedAt ? 1 : -1))[0];
	if (!latest) return null;
	const text = latest.message.content.replace(/\s+/g, ' ').trim() || '📎';
	return (
		<button
			type="button"
			className={styles.bar}
			onClick={() => goToMessage(channelId, latest.message.id)}
			data-flx="teamdesk.pinned-bar"
		>
			<PushPinIcon className={styles.icon} />
			<span className={styles.label}>{pins.length > 1 ? `Закреплено, ${pins.length}:` : 'Закреплено:'}</span>
			<span className={styles.text}>{text}</span>
		</button>
	);
});
