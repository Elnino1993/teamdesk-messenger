// SPDX-License-Identifier: AGPL-3.0-or-later

import {ChannelHeaderIcon} from '@app/features/channel/components/channel_header_components/ChannelHeaderIcon';
import type {Channel} from '@app/features/channel/models/Channel';
import Channels from '@app/features/channel/state/Channels';
import {compareChannels} from '@app/features/channel/utils/ChannelUtils';
import Permission from '@app/features/permissions/state/Permission';
import VoiceRuntime from '@app/features/voice/engine/VoiceRuntime';
import {ChannelTypes, Permissions} from '@fluxer/constants/src/ChannelConstants';
import {PhoneIcon, VideoCameraIcon} from '@phosphor-icons/react';
import {observer} from 'mobx-react-lite';
import type React from 'react';

/** Text channels have no call of their own: the buttons join the space's first voice channel. */
export const TeamDeskChannelCalls: React.FC<{channel: Channel; voiceOnly?: boolean}> = observer(({channel, voiceOnly}) => {
	const guildId = channel.guildId;
	if (!guildId) return null;
	const voice = Channels.getGuildChannels(guildId)
		.filter((item) => item.type === ChannelTypes.GUILD_VOICE && Permission.can(Permissions.CONNECT, item))
		.sort(compareChannels)[0];
	if (!voice) return null;
	const join = (camera: boolean) => () =>
		void VoiceRuntime.withEngine('join', async (engine) => {
			await engine.connectToVoiceChannel(guildId, voice.id);
			if (camera) await engine.setCameraEnabled(true);
		});
	const inside = VoiceRuntime.channelId === voice.id;
	return (
		<>
			<ChannelHeaderIcon icon={PhoneIcon} label={`Созвон: ${voice.name ?? ''}`} isSelected={inside} onClick={join(false)} />
			{!voiceOnly && (
				<ChannelHeaderIcon icon={VideoCameraIcon} label={`Созвон с видео: ${voice.name ?? ''}`} onClick={join(true)} />
			)}
		</>
	);
});
