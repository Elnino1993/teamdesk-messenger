// SPDX-License-Identifier: AGPL-3.0-or-later
// TeamDesk: one left column for everything (desktop). Unread on top, then channels, then direct chats.

import MobileLayout from '@app/features/ui/state/MobileLayout';
import {OfflineBar} from '@app/features/teamdesk/TeamDeskPinnedBar';
import {TeamDeskMentionRows} from '@app/features/teamdesk/TeamDeskMentionRows';
import {Routes} from '@app/app/Routes';
import {ChannelItem} from '@app/features/app/components/layout/ChannelItem';
import RuntimeConfig from '@app/features/app/state/RuntimeConfig';
import Authentication from '@app/features/auth/state/Authentication';
import {getDmRouteChannelId} from '@app/features/channel/components/direct_message/DMListHelpers';
import {DMListItem} from '@app/features/channel/components/direct_message/DMListItem';
import {ChannelCreateModal} from '@app/features/channel/components/modals/ChannelCreateModal';
import {CreateDMModal} from '@app/features/channel/components/modals/CreateDMModal';
import type {Channel} from '@app/features/channel/models/Channel';
import Channels from '@app/features/channel/state/Channels';
import {compareChannels} from '@app/features/channel/utils/ChannelUtils';
import {AddGuildModal} from '@app/features/guild/components/modals/AddGuildModal';
import type {Guild} from '@app/features/guild/models/Guild';
import Guilds from '@app/features/guild/state/Guilds';
import * as MessageCommands from '@app/features/messaging/commands/MessageCommands';
import Messages from '@app/features/messaging/state/MessagingMessages';
import {getSortedDmChannels} from '@app/features/messaging/utils/DmChannelUtils';
import * as NavigationCommands from '@app/features/navigation/commands/NavigationCommands';
import * as RouterUtils from '@app/features/navigation/utils/RouterUtils';
import Permission from '@app/features/permissions/state/Permission';
import {useLocation} from '@app/features/platform/components/router/RouterReact';
import {getProtectedLocalStorage} from '@app/features/platform/state/ProtectedWebStorage';
import Presence from '@app/features/presence/state/Presence';
import ReadStates from '@app/features/read_state/state/ReadStates';
import Relationships from '@app/features/relationship/state/Relationships';
import QuickSwitcher from '@app/features/search/state/QuickSwitcher';
import styles from '@app/features/teamdesk/TeamDeskInbox.module.css';
import {TeamDeskMyTasks} from '@app/features/teamdesk/TeamDeskMyTasks';
import {TeamDeskThreadRows} from '@app/features/teamdesk/TeamDeskThreadRows';
import {TeamDeskUnreadChannel} from '@app/features/teamdesk/TeamDeskUnreadChannel';
import ChannelThreads from '@app/features/threads/state/ChannelThreads';
import {GuildContextMenu} from '@app/features/ui/action_menu/GuildContextMenu';
import {MenuGroup} from '@app/features/ui/action_menu/MenuGroup';
import {MenuItem} from '@app/features/ui/action_menu/MenuItem';
import * as ContextMenuCommands from '@app/features/ui/commands/ContextMenuCommands';
import * as ModalCommands from '@app/features/ui/commands/ModalCommands';
import {modal} from '@app/features/ui/commands/ModalCommands';
import {Avatar} from '@app/features/ui/components/Avatar';
import {Scroller} from '@app/features/ui/components/Scroller';
import {KeybindHint} from '@app/features/ui/keybind_hint/KeybindHint';
import * as UserCommands from '@app/features/user/commands/UserCommands';
import Users from '@app/features/user/state/Users';
import VoiceRuntime from '@app/features/voice/engine/VoiceRuntime';
import {ME} from '@fluxer/constants/src/AppConstants';
import {ChannelTypes, Permissions} from '@fluxer/constants/src/ChannelConstants';
import {StatusTypes} from '@fluxer/constants/src/StatusConstants';
import {RelationshipTypes} from '@fluxer/constants/src/UserConstants';
import {
	BookmarkSimpleIcon,
	CaretDownIcon,
	DotsThreeIcon,
	MagnifyingGlassIcon,
	NotePencilIcon,
	PencilSimpleLineIcon,
	PlusIcon,
	StarIcon,
	UsersThreeIcon,
} from '@phosphor-icons/react';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect, useState} from 'react';

type InboxFilter = 'all' | 'mentions' | 'threads' | 'tasks';

const FILTERS: ReadonlyArray<{value: InboxFilter; label: string}> = [
	{value: 'all', label: 'Входящие'},
	{value: 'mentions', label: 'Упоминания'},
	{value: 'threads', label: 'Треды'},
	{value: 'tasks', label: 'Задачи'},
];

const COLLAPSED_KEY = 'td_inbox_collapsed';

function readCollapsed(): ReadonlyArray<string> {
	try {
		const value: unknown = JSON.parse(getProtectedLocalStorage()?.getItem(COLLAPSED_KEY) ?? '[]');
		return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
	} catch {
		return [];
	}
}

/** People online among friends and chat partners, plus me. */
function countOnline(dmChannels: ReadonlyArray<Channel>): number {
	const ids = new Set<string>();
	for (const channel of dmChannels) for (const id of channel.recipientIds) ids.add(id);
	for (const relation of Relationships.getRelationships()) {
		if (relation.type === RelationshipTypes.FRIEND) ids.add(relation.id);
	}
	const me = Authentication.currentUserId;
	if (me) ids.delete(me);
	let online = 1;
	for (const id of ids) if (Presence.getStatus(id) !== StatusTypes.OFFLINE) online++;
	return online;
}

function peopleOnline(count: number): string {
	const few = count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14);
	return `${count} ${few ? 'человека' : 'человек'} в сети`;
}

function openCreateDm(): void {
	ModalCommands.push(modal(() => <CreateDMModal />));
}

/** For the server every direct message is a mention, so those chats stay in «Входящие» only. */
const mentionsOf = (channel: Channel): number => (channel.guildId ? ReadStates.getMentionCount(channel.id) : 0);

const SectionHeader: React.FC<{
	label: string;
	collapsed?: boolean;
	onToggle?: () => void;
	onAdd?: () => void;
	addLabel?: string;
	onMenu?: (event: React.MouseEvent) => void;
}> = ({label, collapsed, onToggle, onAdd, addLabel, onMenu}) => (
	<div className={styles.section} onContextMenu={onMenu}>
		{onToggle ? (
			<button type="button" className={styles.sectionToggle} aria-expanded={!collapsed} onClick={onToggle}>
				<CaretDownIcon weight="bold" className={collapsed ? styles.caretClosed : styles.caret} />
				{label}
			</button>
		) : (
			<span className={styles.sectionLabel}>{label}</span>
		)}
		{onMenu && (
			<button type="button" className={`${styles.sectionAction} ${styles.quiet}`} aria-label={`Настройки: ${label}`} onClick={onMenu}>
				<DotsThreeIcon weight="bold" />
			</button>
		)}
		{onAdd && (
			<button type="button" className={styles.sectionAction} aria-label={addLabel} title={addLabel} onClick={onAdd}>
				<PlusIcon weight="bold" />
			</button>
		)}
	</div>
);

/** Who is in the voice channel right now. */
const VoiceFaces: React.FC<{guild: Guild; channel: Channel}> = observer(({guild, channel}) => {
	const states = Object.values(VoiceRuntime.getAllVoiceStatesInChannel(guild.id, channel.id));
	const ids = [...new Set(states.map((state) => state.user_id))];
	if (ids.length === 0) return null;
	return (
		<span className={styles.faces}>
			{ids.slice(0, 4).map((id) => {
				const user = Users.getUser(id);
				return user ? <Avatar key={id} user={user} size={20} /> : null;
			})}
			{ids.length > 4 && <small>+{ids.length - 4}</small>}
		</span>
	);
});

const ChannelRow: React.FC<{guild: Guild; channel: Channel; selectedId: string | null}> = observer(
	({guild, channel, selectedId}) => (
		<div className={styles.channel} data-td-voice={channel.isVoiceLike() || undefined}>
			<ChannelItem
				guild={guild}
				channel={channel}
				isDraggingAnything={false}
				isSelectedByPath={selectedId === channel.id}
			/>
			{channel.isVoiceLike() && <VoiceFaces guild={guild} channel={channel} />}
		</div>
	),
);

export const TeamDeskInbox: React.FC = observer(() => {
	const {pathname} = useLocation();
	const [filter, setFilter] = useState<InboxFilter>('all');
	const [collapsed, setCollapsed] = useState(readCollapsed);
	const toggle = (id: string) => {
		const next = collapsed.includes(id) ? collapsed.filter((value) => value !== id) : [...collapsed, id];
		setCollapsed(next);
		try {
			getProtectedLocalStorage()?.setItem(COLLAPSED_KEY, JSON.stringify(next));
		} catch {
			// storage blocked: the choice lasts until reload
		}
	};

	const me = Authentication.currentUserId;
	const dms = RuntimeConfig.directMessagesDisabled ? [] : getSortedDmChannels(Channels.dmChannels, me ?? undefined);
	// chat rows show the latest message, so load it once for the chats in view
	const previewKey = dms.slice(0, 100).map((channel) => channel.id).join(',');
	useEffect(() => {
		const missing = previewKey.split(',').filter((id) => id && !Messages.getCachedMessages(id)?.newest());
		if (missing.length > 0) UserCommands.preloadDMMessages(missing).catch(() => {});
	}, [previewKey]);
	const selectedDmId = getDmRouteChannelId(pathname) ?? null;
	const [, , routeGuildId, routeChannelId] = pathname.split('/');
	const selectedChannelId = routeGuildId && routeGuildId !== ME ? (routeChannelId ?? null) : null;

	const sections = Guilds.getGuilds().map((guild) => ({
		guild,
		channels: Channels.getGuildChannels(guild.id)
			.filter(
				(channel) =>
					channel.type !== ChannelTypes.GUILD_CATEGORY && Permission.can(Permissions.VIEW_CHANNEL, channel),
			)
			.sort((a, b) => Number(a.isVoiceLike()) - Number(b.isVoiceLike()) || compareChannels(a, b)),
	}));
	const channelRows = sections.flatMap(({guild, channels}) => channels.map((channel) => ({guild, channel})));
	const isUnread = (channel: Channel) => ReadStates.hasUnread(channel.id);
	// the open chat stays in its own section, so a row never jumps away while it is being read
	const unreadDms = dms.filter((channel) => channel.id !== selectedDmId && isUnread(channel));
	const unreadChannels = channelRows.filter(({channel}) => channel.id !== selectedChannelId && isUnread(channel));
	const unreadKey = unreadChannels.map(({channel}) => channel.id).join(',');
	useEffect(() => {
		for (const id of unreadKey.split(',')) {
			if (id && !Messages.getCachedMessages(id)?.newest()) {
				MessageCommands.fetchMessages(id, null, null, 1).catch(() => {});
			}
		}
	}, [unreadKey]);
	const unreadIds = new Set([...unreadDms, ...unreadChannels.map((row) => row.channel)].map((channel) => channel.id));
	const mentionTotal = channelRows.reduce((sum, {channel}) => sum + mentionsOf(channel), 0);
	const myThreads = channelRows.flatMap(({channel}) => ChannelThreads.getSidebarThreads(channel.id, null));
	const badge: Record<InboxFilter, number> = {all: unreadIds.size, mentions: mentionTotal, threads: 0, tasks: 0};

	const incoming = Relationships.getRelationships().filter(
		(relation) => relation.type === RelationshipTypes.INCOMING_REQUEST,
	).length;
	const openWorkspaceMenu = (event: React.MouseEvent) =>
		ContextMenuCommands.openFromEvent(event, ({onClose}) => {
			const go = (action: () => void) => () => {
				onClose();
				action();
			};
			return (
				<MenuGroup>
					{!RuntimeConfig.friendsDisabled && (
						<MenuItem
							icon={<UsersThreeIcon size={18} />}
							onClick={go(() => NavigationCommands.selectChannel(ME, null))}
						>
							{incoming > 0 ? `Друзья · новых заявок: ${incoming}` : 'Друзья'}
						</MenuItem>
					)}
					{me && RuntimeConfig.personalNotesEnabled && (
						<MenuItem icon={<NotePencilIcon size={18} />} onClick={go(() => NavigationCommands.selectChannel(ME, me))}>
							Личные заметки
						</MenuItem>
					)}
					<MenuItem icon={<StarIcon size={18} />} onClick={go(() => RouterUtils.transitionTo(Routes.FAVORITES))}>
						Избранное
					</MenuItem>
					<MenuItem
						icon={<BookmarkSimpleIcon size={18} />}
						onClick={go(() => RouterUtils.transitionTo(Routes.BOOKMARKS))}
					>
						Сохранённые сообщения
					</MenuItem>
					<MenuItem icon={<PlusIcon size={18} />} onClick={go(addGuild)}>
						Добавить пространство
					</MenuItem>
				</MenuGroup>
			);
		});

	const openGuildMenu = (guild: Guild) => (event: React.MouseEvent) => {
		event.preventDefault();
		ContextMenuCommands.openFromEvent(event, ({onClose}) => <GuildContextMenu guild={guild} onClose={onClose} />);
	};
	const createChannel = (guild: Guild) => () =>
		ModalCommands.push(modal(() => <ChannelCreateModal guildId={guild.id} />));
	const addGuild = () => ModalCommands.push(modal(() => <AddGuildModal />));

	return (
		<div className={styles.inbox} data-flx="teamdesk.inbox">
			{MobileLayout.isMobileLayout() && <OfflineBar />}
			<header className={styles.workspace}>
				<button
					type="button"
					className={styles.workspaceButton}
					aria-haspopup="menu"
					title="Друзья, заметки, избранное"
					onClick={openWorkspaceMenu}
				>
					<span className={styles.logo} aria-hidden="true">
						<i />
						<i />
						<i />
						<i />
						<i />
						{incoming > 0 && <span className={styles.dot} />}
					</span>
					<span className={styles.workspaceText}>
						<b>{RuntimeConfig.productName}</b>
						<small>{peopleOnline(countOnline(dms))}</small>
					</span>
				</button>
				{RuntimeConfig.dmPickerAvailable && (
					<button type="button" className={styles.compose} aria-label="Новое сообщение" onClick={openCreateDm}>
						<PencilSimpleLineIcon />
					</button>
				)}
			</header>
			<button type="button" className={styles.search} onClick={() => QuickSwitcher.show()}>
				<MagnifyingGlassIcon />
				<span>Поиск по всему</span>
				<span className={styles.shortcutKey}>
					<KeybindHint action="nav_quick_switcher" />
				</span>
			</button>
			<div className={styles.filters} role="group" aria-label="Фильтр чатов">
				{FILTERS.map(({value, label}) => (
					<button
						key={value}
						type="button"
						aria-pressed={filter === value}
						className={filter === value ? `${styles.chip} ${styles.chipOn}` : styles.chip}
						onClick={() => setFilter(value)}
					>
						{label}
						{badge[value] > 0 && <em>{badge[value]}</em>}
					</button>
				))}
			</div>
			<Scroller className={styles.scroller} key="teamdesk-inbox-scroller">
				<div className={styles.content}>
					{filter === 'tasks' ? (
						<TeamDeskMyTasks />
					) : filter === 'threads' ? (
						myThreads.length > 0 ? (
							<>
								<SectionHeader label="Ваши треды" />
								<TeamDeskThreadRows threads={myThreads} />
							</>
						) : (
							<p className={styles.empty}>Здесь появятся треды, в которых вы участвуете</p>
						)
					) : filter === 'mentions' ? (
						<>
							<SectionHeader label="Вас упомянули" />
							<TeamDeskMentionRows />
						</>
					) : (
						<>
							{unreadIds.size > 0 && (
								<>
									<SectionHeader label="Непрочитанные" />
									{unreadDms.map((channel) => (
										<DMListItem key={channel.id} channel={channel} isSelected={false} />
									))}
									{unreadChannels.map(({guild, channel}) => (
										<TeamDeskUnreadChannel key={channel.id} guild={guild} channel={channel} />
									))}
								</>
							)}
							{(
								<>
									{sections.length === 0 && (
										<>
											<SectionHeader label="Каналы" onAdd={addGuild} addLabel="Создать пространство с каналами" />
											<button type="button" className={styles.emptyAction} onClick={addGuild}>
												Создать пространство с каналами
											</button>
										</>
									)}
									{sections.map(({guild, channels}) => {
										const closed = collapsed.includes(guild.id);
										return (
											<section key={guild.id}>
												<SectionHeader
													label={sections.length > 1 ? guild.name : 'Каналы'}
													collapsed={closed}
													onToggle={() => toggle(guild.id)}
													onMenu={openGuildMenu(guild)}
													onAdd={
														Permission.can(Permissions.MANAGE_CHANNELS, {guildId: guild.id})
															? createChannel(guild)
															: undefined
													}
													addLabel="Создать канал"
												/>
												{channels
													.filter((channel) => !unreadIds.has(channel.id))
													.filter((channel) => !closed || channel.id === selectedChannelId)
													.map((channel) => (
														<ChannelRow
															key={channel.id}
															guild={guild}
															channel={channel}
															selectedId={selectedChannelId}
														/>
													))}
											</section>
										);
									})}
									{!RuntimeConfig.directMessagesDisabled && (
										<section>
											<SectionHeader
												label="Личные"
												collapsed={collapsed.includes(ME)}
												onToggle={() => toggle(ME)}
												onAdd={RuntimeConfig.dmPickerAvailable ? openCreateDm : undefined}
												addLabel="Новый личный чат"
											/>
											{dms
												.filter((channel) => !unreadIds.has(channel.id))
												.filter((channel) => !collapsed.includes(ME) || channel.id === selectedDmId)
												.map((channel) => (
													<DMListItem key={channel.id} channel={channel} isSelected={channel.id === selectedDmId} />
												))}
										</section>
									)}
								</>
							)}
						</>
					)}
				</div>
			</Scroller>
		</div>
	);
});
