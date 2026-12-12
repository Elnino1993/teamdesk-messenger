// SPDX-License-Identifier: AGPL-3.0-or-later
// Calls of the approved design (05, 06): people on the left, the chat of the call on the right, controls below.

import {ChannelChatLayout} from '@app/features/channel/components/ChannelChatLayout';
import type {Channel} from '@app/features/channel/models/Channel';
import ChannelChatReveal from '@app/features/channel/state/ChannelChatReveal';
import * as ChannelUtils from '@app/features/channel/utils/ChannelUtils';
import Permission from '@app/features/permissions/state/Permission';
import {AddFriendsToGroupModal} from '@app/features/relationship/components/modals/AddFriendsToGroupModal';
import styles from '@app/features/teamdesk/calls/TeamDeskCall.module.css';
import {InviteDialog} from '@app/features/teamdesk/dialogs/TeamDeskDialogs';
import * as ContextMenuCommands from '@app/features/ui/commands/ContextMenuCommands';
import * as ModalCommands from '@app/features/ui/commands/ModalCommands';
import {modal} from '@app/features/ui/commands/ModalCommands';
import Users from '@app/features/user/state/Users';
import {VoiceMoreOptionsMenu} from '@app/features/voice/components/VoiceSettingsMenus';
import VoiceRuntime from '@app/features/voice/engine/VoiceRuntime';
import {ME} from '@fluxer/constants/src/AppConstants';
import {ChannelTypes, Permissions} from '@fluxer/constants/src/ChannelConstants';
import {DotsThreeIcon, SpeakerHighIcon, UserPlusIcon, XIcon} from '@phosphor-icons/react';
import {makeAutoObservable} from 'mobx';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect, useState} from 'react';

class CallChatState {
	open = true;
	constructor() {
		makeAutoObservable(this, {}, {autoBind: true});
	}
	set(open: boolean): void {
		this.open = open;
	}
}
export const CallChat = new CallChatState();

function peopleCount(count: number): string {
	const ten = count % 10;
	const teen = count % 100 >= 11 && count % 100 <= 14;
	if (ten === 1 && !teen) return `${count} участник`;
	if (ten >= 2 && ten <= 4 && !teen) return `${count} участника`;
	return `${count} участников`;
}

function clock(ms: number): string {
	const total = Math.max(0, Math.floor(ms / 1000));
	const two = (value: number) => String(value).padStart(2, '0');
	const hours = Math.floor(total / 3600);
	return `${hours ? `${hours}:` : ''}${two(Math.floor(total / 60) % 60)}:${two(total % 60)}`;
}

/** "4 участника · 18:42", or who is sharing the screen. */
export const CallSubtitle: React.FC<{channel: Channel}> = observer(({channel}) => {
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(timer);
	}, []);
	const states = Object.values(VoiceRuntime.getAllVoiceStatesInChannel(channel.guildId ?? ME, channel.id));
	const participants = Object.values(VoiceRuntime.participants);
	const people = new Set(states.map((state) => state.user_id)).size || participants.length;
	const sharing = states.find((state) => state.self_stream);
	const started = Math.min(...participants.map((participant) => participant.joinedAt ?? Number.POSITIVE_INFINITY));
	const who = sharing
		? `${sharing.user_id === Users.currentUser?.id ? 'Вы показываете' : `${Users.getUser(sharing.user_id)?.displayName ?? 'Участник'} показывает`} экран`
		: peopleCount(people);
	return (
		<small>
			{who}
			{Number.isFinite(started) && ` · ${clock(now - started)}`}
		</small>
	);
});

const CallHeader: React.FC<{channel: Channel}> = observer(({channel}) => {
	const title = channel.guildId ? (channel.name ?? '') : ChannelUtils.getDMDisplayName(channel);
	const isGroup = channel.type === ChannelTypes.GROUP_DM;
	const canInvite = isGroup || (channel.guildId && Permission.can(Permissions.CREATE_INSTANT_INVITE, channel));
	return (
		<header className={styles.header}>
			<span className={styles.icon} aria-hidden="true">
				<SpeakerHighIcon />
			</span>
			<div>
				<b>{title}</b>
				<CallSubtitle channel={channel} />
			</div>
			{canInvite && (
				<button
					type="button"
					aria-label="Пригласить в звонок"
					title="Пригласить в звонок"
					onClick={() =>
						ModalCommands.push(
							modal(() =>
								isGroup ? <AddFriendsToGroupModal channelId={channel.id} /> : <InviteDialog channelId={channel.id} />,
							),
						)
					}
				>
					<UserPlusIcon />
				</button>
			)}
			<button
				type="button"
				aria-label="Ещё"
				title="Ещё"
				aria-haspopup="menu"
				onClick={(event) =>
					ContextMenuCommands.openFromEvent(event, ({onClose}) => <VoiceMoreOptionsMenu onClose={onClose} />)
				}
			>
				<DotsThreeIcon weight="bold" />
			</button>
		</header>
	);
});

export const CallLayout: React.FC<{
	channel: Channel;
	surface: React.ReactNode;
	messages: React.ReactNode;
	textarea: React.ReactNode;
}> = observer(({channel, surface, messages, textarea}) => {
	const sharing = Object.values(VoiceRuntime.getAllVoiceStatesInChannel(channel.guildId ?? ME, channel.id)).some(
		(state) => state.self_stream,
	);
	useEffect(() => CallChat.set(!sharing), [sharing]);
	const requested = ChannelChatReveal.isRequested(channel.id);
	useEffect(() => {
		if (!requested) return;
		CallChat.set(true);
		ChannelChatReveal.consume(channel.id);
	}, [requested, channel.id]);
	return (
		<div className={styles.call} data-flx="teamdesk.call">
			<section className={styles.main}>
				<CallHeader channel={channel} />
				<div className={styles.surface}>{surface}</div>
			</section>
			{CallChat.open && (
				<aside className={styles.chat} aria-label="Чат звонка">
					<header>
						<h2>Чат звонка</h2>
						<button type="button" aria-label="Закрыть чат звонка" onClick={() => CallChat.set(false)}>
							<XIcon />
						</button>
					</header>
					{/* the same flat messages and one-line reply field as in a thread */}
					<div className={styles.chatBody} data-flx="threads.thread-side-panel.panel">
						<ChannelChatLayout messages={messages} textarea={textarea} />
					</div>
				</aside>
			)}
		</div>
	);
});
