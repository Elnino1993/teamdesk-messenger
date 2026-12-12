// SPDX-License-Identifier: AGPL-3.0-or-later
// Phone tabs of the approved design (29): my tasks, notifications, profile. Plus the group panel (03).

import {listTime} from '@app/features/teamdesk/TeamDeskTime';
import {Permissions} from '@fluxer/constants/src/ChannelConstants';
import {InviteDialog} from '@app/features/teamdesk/dialogs/TeamDeskDialogs';
import Permission from '@app/features/permissions/state/Permission';
import MemberList from '@app/features/member/state/MemberList';
import * as RecentMentionCommands from '@app/features/notification/commands/RecentMentionCommands';
import MentionFeed from '@app/features/notification/state/MentionFeed';
import type {Channel} from '@app/features/channel/models/Channel';
import Channels from '@app/features/channel/state/Channels';
import {useLeaveGroup} from '@app/features/guild/hooks/useLeaveGroup';
import Messages from '@app/features/messaging/state/MessagingMessages';
import {goToMessage} from '@app/features/messaging/utils/MessageNavigator';
import {useLocation} from '@app/features/platform/components/router/RouterReact';
import Presence from '@app/features/presence/state/Presence';
import {AddFriendsToGroupModal} from '@app/features/relationship/components/modals/AddFriendsToGroupModal';
import styles from '@app/features/teamdesk/pages/TeamDeskMobile.module.css';
import {TeamDeskSettings} from '@app/features/teamdesk/settings/TeamDeskSettings';
import {TeamDeskMyTasks} from '@app/features/teamdesk/TeamDeskMyTasks';
import {Section} from '@app/features/teamdesk/ui/TeamDeskUI';
import {openThread} from '@app/features/threads/commands/ThreadNavigation';
import ChannelThreads from '@app/features/threads/state/ChannelThreads';
import Guilds from '@app/features/guild/state/Guilds';
import * as ModalCommands from '@app/features/ui/commands/ModalCommands';
import {modal} from '@app/features/ui/commands/ModalCommands';
import {Avatar} from '@app/features/ui/components/Avatar';
import * as UserProfileCommands from '@app/features/user/commands/UserProfileCommands';
import type {User} from '@app/features/user/models/User';
import Users from '@app/features/user/state/Users';
import {StatusTypes} from '@fluxer/constants/src/StatusConstants';
import {SignOutIcon, UserPlusIcon, XIcon} from '@phosphor-icons/react';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect, useState} from 'react';

const Head: React.FC<{title: string; hint?: string}> = ({title, hint}) => (
	<header className={styles.head}>
		<h1>{title}</h1>
		{hint && <small>{hint}</small>}
	</header>
);

const placeOf = (channelId: string): string => {
	const channel = Channels.getChannel(channelId);
	if (!channel) return '';
	return channel.guildId ? `#${channel.name ?? ''}` : 'личный чат';
};

const Row: React.FC<{user: User | undefined; title: string; text: string; time: string; mention?: boolean; onClick: () => void}> = ({
	user,
	title,
	text,
	time,
	mention,
	onClick,
}) => (
	<button type="button" className={styles.row} onClick={onClick}>
		{user && <Avatar user={user} size={40} />}
		<span>
			<b>{title}</b>
			<small>{text}</small>
		</span>
		<span className="td-row-side">
			{time}
			{mention && <em className="td-at">@</em>}
		</span>
	</button>
);

const NotificationsTab: React.FC = observer(() => {
	const {recentMentions, fetched} = MentionFeed;
	useEffect(() => {
		if (!fetched) void RecentMentionCommands.fetch();
	}, [fetched]);
	const threads = Guilds.getGuilds()
		.flatMap((guild) => ChannelThreads.getGuildThreads(guild.id))
		.filter((thread) => thread.lastMessageId && Messages.getMessage(thread.id, thread.lastMessageId))
		.slice(0, 20);
	const empty = fetched && recentMentions.length === 0 && threads.length === 0;
	return (
		<>
			<Head title="Уведомления" />
			<div className={styles.scroll}>
				{recentMentions.length > 0 && <Section>Вас упомянули</Section>}
				{recentMentions.map((message) => (
					<Row
						key={message.id}
						user={message.author}
						title={placeOf(message.channelId)}
						text={`${message.author.displayName}: ${message.content.replace(/<@!?\d+>/g, '@вы').replace(/\s+/g, ' ')}`}
						time={listTime(message.timestamp)}
						mention
						onClick={() => goToMessage(message.channelId, message.id)}
					/>
				))}
				{threads.length > 0 && <Section>Ответы в тредах</Section>}
				{threads.map((thread) => {
					const last = Messages.getMessage(thread.id, thread.lastMessageId!)!;
					return (
						<Row
							key={thread.id}
							user={last.author}
							title={last.author.displayName}
							text={last.content.replace(/\s+/g, ' ')}
							time={listTime(last.timestamp)}
							onClick={() => openThread(thread)}
						/>
					);
				})}
				{empty && <p className={styles.empty}>Новых уведомлений нет. Здесь появятся упоминания и ответы в тредах.</p>}
			</div>
		</>
	);
});

/** /notifications shows notifications, /notifications?view=tasks shows my tasks. */
export const MobileNotificationsPage: React.FC = observer(() => {
	const {search} = useLocation();
	const [openCount, setOpenCount] = useState<number | null>(null);
	const tasks = new URLSearchParams(search).get('view') === 'tasks';
	return (
		<div className={styles.page} data-flx="teamdesk.mobile-page">
			{tasks ? (
				<>
					<Head title="Мои задачи" hint={openCount === null ? undefined : `Открытых: ${openCount}`} />
					<div className={styles.scroll}>
						<TeamDeskMyTasks onLoaded={setOpenCount} />
					</div>
				</>
			) : (
				<NotificationsTab />
			)}
		</div>
	);
});

export const MobileProfilePage: React.FC = observer(() => {
	const user = Users.currentUser;
	if (!user) return null;
	return (
		<div className={styles.page} data-flx="teamdesk.mobile-page">
			<TeamDeskSettings
				mobile
				onClose={() => undefined}
				intro={
					<div className={styles.me}>
						<Avatar user={user} size={56} status={Presence.getStatus(user.id)} />
						<span>
							<b>{user.displayName}</b>
							<small>{Presence.getCustomStatus(user.id)?.text || 'в сети'}</small>
						</span>
					</div>
				}
			/>
		</div>
	);
});

export const GroupPanel: React.FC<{channel: Channel}> = observer(({channel}) => {
	const leave = useLeaveGroup();
	const me = Users.currentUser;
	const people = [me, ...channel.recipientIds.map((id) => Users.getUser(id))].filter((user): user is User => Boolean(user));
	const isOnline = (user: User) => user.id === me?.id || Presence.getStatus(user.id) !== StatusTypes.OFFLINE;
	const groups: ReadonlyArray<[string, ReadonlyArray<User>]> = [
		['В сети', people.filter(isOnline)],
		['Не в сети', people.filter((user) => !isOnline(user))],
	];
	return (
		<aside className={styles.panel} aria-label="Участники" data-flx="teamdesk.group-panel">
			<header>
				<h2>Участники</h2>
				<button type="button" aria-label="Скрыть участников" onClick={() => MemberList.toggleDefaultHiddenChannelMembers(channel.id)}>
					<XIcon />
				</button>
			</header>
			<div>
				<button
					type="button"
					className={styles.add}
					onClick={() => ModalCommands.push(modal(() => <AddFriendsToGroupModal channelId={channel.id} />))}
				>
					<UserPlusIcon aria-hidden="true" />
					Добавить в группу
				</button>
				{groups.map(
					([label, users]) =>
						users.length > 0 && (
							<div key={label}>
								<Section>
									{label}, {users.length}
								</Section>
								{users.map((user) => (
									<button
										key={user.id}
										type="button"
										className={styles.member}
										onClick={() => UserProfileCommands.openUserProfile(user.id)}
									>
										<Avatar user={user} size={34} status={Presence.getStatus(user.id)} />
										<span>
											<b>{user.displayName}</b>
											<small>
												{user.id === me?.id
													? 'это вы'
													: Presence.getCustomStatus(user.id)?.text || (isOnline(user) ? 'в сети' : 'не в сети')}
											</small>
										</span>
										{user.id === channel.ownerId && <em>создатель</em>}
									</button>
								))}
							</div>
						),
				)}
				<button type="button" className={styles.leave} onClick={() => leave(channel.id)}>
					<SignOutIcon aria-hidden="true" />
					Выйти из группы
				</button>
			</div>
		</aside>
	);
});

/** The same panel for a channel: the list itself is virtual, so it keeps its own component. */
export const MembersPanel: React.FC<{channel: Channel; children: React.ReactNode}> = observer(({channel, children}) => (
	<aside className={styles.panel} aria-label="Участники" data-flx="teamdesk.members-panel">
		<header>
			<h2>Участники</h2>
			<button
				type="button"
				aria-label="Скрыть участников"
				onClick={() => MemberList.toggleDefaultHiddenChannelMembers(channel.id)}
			>
				<XIcon />
			</button>
		</header>
		{Permission.can(Permissions.CREATE_INSTANT_INVITE, channel) && (
			<button
				type="button"
				className={`${styles.add} ${styles.invite}`}
				onClick={() => ModalCommands.push(modal(() => <InviteDialog channelId={channel.id} />))}
			>
				<UserPlusIcon aria-hidden="true" />
				Пригласить людей
			</button>
		)}
		<div className={styles.list}>{children}</div>
	</aside>
));
