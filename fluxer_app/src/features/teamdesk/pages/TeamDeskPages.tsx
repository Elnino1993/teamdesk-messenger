// SPDX-License-Identifier: AGPL-3.0-or-later
// Full-page screens of the approved design: friends (08), favorites (14), saved messages (15).

import * as PrivateChannelCommands from '@app/features/channel/commands/PrivateChannelCommands';
import type {Channel} from '@app/features/channel/models/Channel';
import Channels from '@app/features/channel/state/Channels';
import * as ChannelUtils from '@app/features/channel/utils/ChannelUtils';
import {AddFriendForm} from '@app/features/channel/components/direct_message/AddFriendForm';
import * as SavedMessageCommands from '@app/features/messaging/commands/SavedMessageCommands';
import {SafeMarkdown} from '@app/features/messaging/components/markdown';
import {MarkdownContext} from '@app/features/messaging/components/markdown/renderers/RendererTypes';
import Favorites from '@app/features/messaging/state/Favorites';
import Messages from '@app/features/messaging/state/MessagingMessages';
import SavedMessages from '@app/features/messaging/state/SavedMessages';
import {goToMessage} from '@app/features/messaging/utils/MessageNavigator';
import * as NavigationCommands from '@app/features/navigation/commands/NavigationCommands';
import Presence from '@app/features/presence/state/Presence';
import * as RelationshipCommands from '@app/features/relationship/commands/RelationshipCommands';
import Relationships from '@app/features/relationship/state/Relationships';
import QuickSwitcher from '@app/features/search/state/QuickSwitcher';
import styles from '@app/features/teamdesk/pages/TeamDeskPages.module.css';
import {Btn, Card, IconBtn, Section} from '@app/features/teamdesk/ui/TeamDeskUI';
import {DMContextMenu} from '@app/features/ui/action_menu/DMContextMenu';
import * as ContextMenuCommands from '@app/features/ui/commands/ContextMenuCommands';
import * as ModalCommands from '@app/features/ui/commands/ModalCommands';
import {modal} from '@app/features/ui/commands/ModalCommands';
import {Avatar} from '@app/features/ui/components/Avatar';
import * as Modal from '@app/features/app/components/dialogs/Modal';
import * as UserProfileCommands from '@app/features/user/commands/UserProfileCommands';
import type {User} from '@app/features/user/models/User';
import Users from '@app/features/user/state/Users';
import * as DateUtils from '@app/features/user/utils/DateFormatting';
import * as CallUtils from '@app/features/voice/utils/CallUtils';
import {ME} from '@fluxer/constants/src/AppConstants';
import {StatusTypes} from '@fluxer/constants/src/StatusConstants';
import {RelationshipTypes} from '@fluxer/constants/src/UserConstants';
import {useLingui} from '@lingui/react/macro';
import {
	BookmarkSimpleIcon,
	CaretRightIcon,
	ChatCircleTextIcon,
	DotsThreeIcon,
	MagnifyingGlassIcon,
	PhoneIcon,
	StarIcon,
	TrashIcon,
	UserPlusIcon,
	UsersIcon,
} from '@phosphor-icons/react';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect, useState} from 'react';

const plural = (count: number, one: string, few: string, many: string): string => {
	const ten = count % 10;
	const teen = count % 100 >= 11 && count % 100 <= 14;
	if (ten === 1 && !teen) return `${count} ${one}`;
	if (ten >= 2 && ten <= 4 && !teen) return `${count} ${few}`;
	return `${count} ${many}`;
};

export const PageShell: React.FC<{
	icon: React.ReactNode;
	title: string;
	hint: string;
	tools?: React.ReactNode;
	children: React.ReactNode;
}> = ({icon, title, hint, tools, children}) => (
	<div className={styles.page} data-flx="teamdesk.page">
		<header>
			<span className={styles.icon} aria-hidden="true">
				{icon}
			</span>
			<div>
				<h1>{title}</h1>
				<small>{hint}</small>
			</div>
			<div className={styles.tools}>{tools}</div>
		</header>
		<div className={styles.body}>
			<div className={styles.inner}>{children}</div>
		</div>
	</div>
);

type Tab = 'all' | 'online' | 'requests' | 'blocked';

const AddFriendModal: React.FC = () => (
	<Modal.Root size="small" centered>
		<Modal.Header title="Добавить друга" />
		<Modal.Content>
			<div className={styles.addFriend}>
				<p>Введите имя пользователя. Человек получит заявку.</p>
				<AddFriendForm />
			</div>
		</Modal.Content>
	</Modal.Root>
);

const callPerson = async (i18n: ReturnType<typeof useLingui>['i18n'], user: User) => {
	const channelId = await PrivateChannelCommands.ensureDMChannel(user.id);
	NavigationCommands.selectChannel(ME, channelId);
	await CallUtils.requestStartCall(i18n, channelId, {});
};

const FriendRow: React.FC<{user: User}> = observer(({user}) => {
	const {i18n} = useLingui();
	const status = Presence.getStatus(user.id);
	const online = status !== StatusTypes.OFFLINE;
	const openMenu = async (event: React.MouseEvent<HTMLButtonElement>) => {
		const {clientX, clientY} = event;
		const channel = Channels.getChannel(await PrivateChannelCommands.ensureDMChannel(user.id));
		if (!channel) return;
		ContextMenuCommands.openAtPoint({x: clientX, y: clientY}, ({onClose}) => (
			<DMContextMenu channel={channel} recipient={user} onClose={onClose} />
		));
	};
	return (
		<Card
			icon={<Avatar user={user} size={40} status={status} />}
			title={user.displayName}
			hint={Presence.getCustomStatus(user.id)?.text || (online ? 'в сети' : 'не в сети')}
			onClick={() => UserProfileCommands.openUserProfile(user.id)}
			actions={
				<>
					<IconBtn label="Написать" onClick={() => void PrivateChannelCommands.openDMChannel(user.id)}>
						<ChatCircleTextIcon />
					</IconBtn>
					<IconBtn label="Позвонить" onClick={() => void callPerson(i18n, user)}>
						<PhoneIcon />
					</IconBtn>
					<IconBtn label="Ещё" onClick={(event) => void openMenu(event)}>
						<DotsThreeIcon weight="bold" />
					</IconBtn>
				</>
			}
		/>
	);
});

export const FriendsPage: React.FC = observer(() => {
	const [tab, setTab] = useState<Tab>('all');
	const relations = Relationships.getRelationships();
	const people = (type: number): Array<User> =>
		relations
			.filter((relation) => relation.type === type)
			.map((relation) => Users.getUser(relation.id))
			.filter((user): user is User => user !== undefined)
			.sort((a, b) => a.displayName.localeCompare(b.displayName));
	const friends = people(RelationshipTypes.FRIEND);
	const incoming = people(RelationshipTypes.INCOMING_REQUEST);
	const outgoing = people(RelationshipTypes.OUTGOING_REQUEST);
	const blocked = people(RelationshipTypes.BLOCKED);
	const online = friends.filter((user) => Presence.getStatus(user.id) !== StatusTypes.OFFLINE);
	const offline = friends.filter((user) => !online.includes(user));
	const tabs: ReadonlyArray<{id: Tab; label: string; badge?: number}> = [
		{id: 'all', label: `Все ${friends.length}`},
		{id: 'online', label: `В сети ${online.length}`},
		{id: 'requests', label: 'Заявки', badge: incoming.length},
		{id: 'blocked', label: 'Заблокированные'},
	];
	const showRequests = tab === 'requests' || (tab === 'all' && incoming.length > 0);
	const empty: Record<Tab, string | null> = {
		all: friends.length + incoming.length === 0 ? 'Друзей пока нет. Добавьте коллег, чтобы писать и звонить им отсюда.' : null,
		online: online.length === 0 ? 'Сейчас никого нет в сети.' : null,
		requests: incoming.length + outgoing.length === 0 ? 'Новых заявок нет.' : null,
		blocked: blocked.length === 0 ? 'Вы никого не заблокировали.' : null,
	};
	return (
		<PageShell
			icon={<UsersIcon />}
			title="Друзья"
			hint={`${plural(friends.length, 'человек', 'человека', 'человек')}, ${online.length} в сети`}
			tools={
				<IconBtn label="Поиск по всему" onClick={() => QuickSwitcher.show()}>
					<MagnifyingGlassIcon />
				</IconBtn>
			}
		>
			<div className={styles.tabs}>
				{tabs.map(({id, label, badge}) => (
					<button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
						{label}
						{badge ? <em>{badge}</em> : null}
					</button>
				))}
				<Btn kind="primary" onClick={() => ModalCommands.push(modal(() => <AddFriendModal />))}>
					<UserPlusIcon />
					Добавить друга
				</Btn>
			</div>
			{showRequests && incoming.length > 0 && <Section>{incoming.length > 1 ? 'Заявки в друзья' : 'Заявка в друзья'}</Section>}
			{showRequests &&
				incoming.map((user) => (
					<Card
						key={user.id}
						icon={<Avatar user={user} size={40} />}
						title={user.displayName}
						hint="хочет добавить вас"
						onClick={() => UserProfileCommands.openUserProfile(user.id)}
						actions={
							<>
								<Btn kind="primary" onClick={() => void RelationshipCommands.acceptFriendRequest(user.id)}>
									Принять
								</Btn>
								<Btn onClick={() => void RelationshipCommands.removeRelationship(user.id)}>Отклонить</Btn>
							</>
						}
					/>
				))}
			{tab === 'requests' && outgoing.length > 0 && <Section>Вы отправили</Section>}
			{tab === 'requests' &&
				outgoing.map((user) => (
					<Card
						key={user.id}
						icon={<Avatar user={user} size={40} />}
						title={user.displayName}
						hint="ещё не ответил(а)"
						actions={<Btn onClick={() => void RelationshipCommands.removeRelationship(user.id)}>Отозвать</Btn>}
					/>
				))}
			{(tab === 'all' || tab === 'online') && online.length > 0 && (
				<>
					<Section>В сети</Section>
					{online.map((user) => (
						<FriendRow key={user.id} user={user} />
					))}
				</>
			)}
			{tab === 'all' && offline.length > 0 && (
				<>
					<Section>Не в сети</Section>
					{offline.map((user) => (
						<FriendRow key={user.id} user={user} />
					))}
				</>
			)}
			{tab === 'blocked' &&
				blocked.map((user) => (
					<Card
						key={user.id}
						icon={<Avatar user={user} size={40} />}
						title={user.displayName}
						actions={<Btn onClick={() => void RelationshipCommands.removeRelationship(user.id)}>Разблокировать</Btn>}
					/>
				))}
			{empty[tab] && <p className={styles.empty}>{empty[tab]}</p>}
		</PageShell>
	);
});

/** "#channel" tile, or the person's picture for a direct chat. */
export const ChannelTile: React.FC<{channel: Channel; size?: number}> = observer(({channel, size = 40}) => {
	const user = !channel.guildId && channel.recipientIds.length === 1 ? Users.getUser(channel.recipientIds[0]!) : undefined;
	if (user) return <Avatar user={user} size={size} status={Presence.getStatus(user.id)} />;
	return (
		<span className={styles.hash} style={{width: size, height: size}} aria-hidden="true">
			{channel.guildId ? '#' : <UsersIcon />}
		</span>
	);
});

export const channelTitle = (channel: Channel): string =>
	channel.guildId ? (channel.name ?? '') : ChannelUtils.getDMDisplayName(channel);

const lastLine = (channel: Channel): string => {
	const last = Messages.getCachedMessages(channel.id)?.newest();
	if (!last) return channel.guildId ? 'Канал' : 'Личный чат';
	const author = last.author.id === Users.currentUser?.id ? 'Вы' : last.author.displayName;
	return `${author}: ${last.content.replace(/\s+/g, ' ') || 'вложение'}`;
};

export const FavoritesPage: React.FC = observer(() => {
	const channels = Favorites.sortedChannels
		.map((favorite) => Channels.getChannel(favorite.channelId))
		.filter((channel): channel is Channel => channel !== undefined);
	return (
		<PageShell icon={<StarIcon />} title="Избранное" hint="Чаты, которые нужны чаще всего">
			{channels.length === 0 ? (
				<p className={styles.empty}>
					Пока пусто. Откройте чат, нажмите «Ещё» справа вверху и выберите «Добавить в избранное».
				</p>
			) : (
				<div className={styles.tiles}>
					{channels.map((channel) => (
						<button
							key={channel.id}
							type="button"
							onClick={() => NavigationCommands.selectChannel(channel.guildId ?? ME, channel.id)}
						>
							<ChannelTile channel={channel} />
							<span>
								<b>{channelTitle(channel)}</b>
								<small>{lastLine(channel)}</small>
							</span>
						</button>
					))}
				</div>
			)}
		</PageShell>
	);
});

export const SavedPage: React.FC = observer(() => {
	const {i18n} = useLingui();
	const {savedMessages, fetched} = SavedMessages;
	useEffect(() => {
		if (!fetched) void SavedMessageCommands.fetch();
	}, [fetched]);
	const place = (channelId: string): string => {
		const channel = Channels.getChannel(channelId);
		if (!channel) return 'Чат';
		if (channel.isThread()) return `Тред «${channel.name ?? ''}»`;
		return channel.guildId ? `#${channel.name ?? ''}` : 'Личный чат';
	};
	return (
		<PageShell
			icon={<BookmarkSimpleIcon />}
			title="Сохранённые сообщения"
			hint={plural(savedMessages.length, 'сообщение', 'сообщения', 'сообщений')}
		>
			{fetched && savedMessages.length === 0 && (
				<p className={styles.empty}>Пока пусто. Нажмите на сообщение правой кнопкой и выберите «Сохранить».</p>
			)}
			{savedMessages.map((message) => (
				<Card
					key={message.id}
					icon={<Avatar user={message.author} size={36} />}
					title={message.author.displayName}
					hint={`${place(message.channelId)} · ${DateUtils.getRelativeDateString(message.timestamp, i18n)}`}
					text={
						<SafeMarkdown
							content={message.content || 'Вложение'}
							options={{
								context: MarkdownContext.STANDARD_WITHOUT_JUMBO,
								channelId: message.channelId,
								messageId: message.id,
							}}
						/>
					}
					actions={
						<>
							<IconBtn label="Перейти к сообщению" onClick={() => goToMessage(message.channelId, message.id)}>
								<CaretRightIcon />
							</IconBtn>
							<IconBtn label="Убрать из сохранённых" onClick={() => void SavedMessageCommands.remove(i18n, message.id)}>
								<TrashIcon />
							</IconBtn>
						</>
					}
				/>
			))}
			{savedMessages.length > 0 && SavedMessages.getHasMore() && (
				<Btn disabled={SavedMessages.getIsLoadingMore()} onClick={() => void SavedMessageCommands.loadMore()}>
					Показать ещё
				</Btn>
			)}
		</PageShell>
	);
});
