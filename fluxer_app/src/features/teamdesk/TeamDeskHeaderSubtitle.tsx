// SPDX-License-Identifier: AGPL-3.0-or-later

import Channels from '@app/features/channel/state/Channels';
import type {Channel} from '@app/features/channel/models/Channel';
import Guilds from '@app/features/guild/state/Guilds';
import GuildMembers from '@app/features/member/state/GuildMembers';
import Presence from '@app/features/presence/state/Presence';
import {StatusTypes} from '@fluxer/constants/src/StatusConstants';
import {observer} from 'mobx-react-lite';
import type React from 'react';

function members(count: number): string {
	const ten = count % 10;
	const teen = count % 100 >= 11 && count % 100 <= 14;
	if (ten === 1 && !teen) return `${count} участник`;
	if (ten >= 2 && ten <= 4 && !teen) return `${count} участника`;
	return `${count} участников`;
}

/** Second line of the chat header: who is here. */
export const TeamDeskHeaderSubtitle: React.FC<{channel: Channel}> = observer(({channel}) => {
	let text: string | null = null;
	if (channel.isThread()) {
		text = `#${Channels.getChannel(channel.parentId ?? '')?.name ?? ''}`;
	} else if (channel.guildId) {
		const guild = Guilds.getGuild(channel.guildId);
		const count = Math.max(guild?.memberCount ?? 0, GuildMembers.getMemberCount(channel.guildId));
		text = count > 0 ? members(count) : null;
	} else if (channel.recipientIds.length > 1) {
		text = members(channel.recipientIds.length + 1);
	} else if (channel.recipientIds[0]) {
		text = Presence.getStatus(channel.recipientIds[0]) === StatusTypes.OFFLINE ? 'не в сети' : 'в сети';
	}
	return text ? <small data-flx="teamdesk.header-subtitle">{text}</small> : null;
});
