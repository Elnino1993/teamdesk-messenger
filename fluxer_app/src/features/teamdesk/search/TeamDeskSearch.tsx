// SPDX-License-Identifier: AGPL-3.0-or-later
// Search of the approved design: everything at once (12, Ctrl K) and inside one chat (13).

import * as PrivateChannelCommands from '@app/features/channel/commands/PrivateChannelCommands';
import type {Channel} from '@app/features/channel/models/Channel';
import Channels from '@app/features/channel/state/Channels';
import * as ChannelUtils from '@app/features/channel/utils/ChannelUtils';
import Guilds from '@app/features/guild/state/Guilds';
import GuildMembers from '@app/features/member/state/GuildMembers';
import type {Message} from '@app/features/messaging/models/MessagingMessage';
import {goToMessage} from '@app/features/messaging/utils/MessageNavigator';
import * as NavigationCommands from '@app/features/navigation/commands/NavigationCommands';
import Permission from '@app/features/permissions/state/Permission';
import Relationships from '@app/features/relationship/state/Relationships';
import QuickSwitcher from '@app/features/search/state/QuickSwitcher';
import {isIndexing, type MessageSearchParams, searchMessages} from '@app/features/search/utils/SearchUtils';
import styles from '@app/features/teamdesk/search/TeamDeskSearch.module.css';
import {STATUS_LABEL} from '@app/features/teamdesk/TeamDeskTaskChips';
import {fetchMyTasks, type TeamDeskTask} from '@app/features/teamdesk/TeamDeskTasks';
import {listTime} from '@app/features/teamdesk/TeamDeskTime';
import {Section} from '@app/features/teamdesk/ui/TeamDeskUI';
import {openThread} from '@app/features/threads/commands/ThreadNavigation';
import ChannelThreads from '@app/features/threads/state/ChannelThreads';
import {Avatar} from '@app/features/ui/components/Avatar';
import type {User} from '@app/features/user/models/User';
import Users from '@app/features/user/state/Users';
import {ME} from '@fluxer/constants/src/AppConstants';
import {ChannelTypes, Permissions} from '@fluxer/constants/src/ChannelConstants';
import {RelationshipTypes} from '@fluxer/constants/src/UserConstants';
import * as SnowflakeUtils from '@fluxer/snowflake/src/SnowflakeUtils';
import type {I18n} from '@lingui/core';
import {useLingui} from '@lingui/react/macro';
import {CheckSquareIcon, HashIcon, MagnifyingGlassIcon, SpeakerHighIcon, XIcon} from '@phosphor-icons/react';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect, useMemo, useRef, useState} from 'react';

const has = (text: string | null | undefined, query: string): boolean =>
	Boolean(text?.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru')));

/** Message text without markup, with names instead of ids. */
function plain(content: string): string {
	return content
		.replace(/<@!?(\d+)>/g, (_, id: string) => `@${Users.getUser(id)?.displayName ?? 'человек'}`)
		.replace(/<#(\d+)>/g, (_, id: string) => `#${Channels.getChannel(id)?.name ?? 'канал'}`)
		.replace(/<a?(:\w+:)\d+>/g, '$1')
		.replace(/\*\*|__|~~|\|\||`+/g, '')
		.replace(/\s+/g, ' ')
		.trim();
}

const Highlight: React.FC<{text: string; query: string}> = ({text, query}) => {
	const at = query ? text.toLocaleLowerCase('ru').indexOf(query.toLocaleLowerCase('ru')) : -1;
	if (at < 0) return <>{text}</>;
	// a long message is shown from just before the match
	const from = at > 60 ? text.lastIndexOf(' ', at - 30) + 1 : 0;
	return (
		<>
			{from > 0 && '…'}
			{text.slice(from, at)}
			<mark>{text.slice(at, at + query.length)}</mark>
			{text.slice(at + query.length)}
		</>
	);
};

type Found = {state: 'idle' | 'loading' | 'error' | 'ready'; messages: ReadonlyArray<Message>; total: number};
const NOTHING: Found = {state: 'idle', messages: [], total: 0};

/** Runs a message search a moment after typing stops. The server may need time to build its index. */
function useMessageSearch(
	params: MessageSearchParams | null,
	context: {channelId?: string; guildId?: string | null},
): Found {
	const {i18n} = useLingui();
	const [found, setFound] = useState<Found>(NOTHING);
	const key = params && JSON.stringify([params, context]);
	useEffect(() => {
		if (!key) {
			setFound(NOTHING);
			return;
		}
		let alive = true;
		let timer: ReturnType<typeof setTimeout>;
		const [body, where] = JSON.parse(key) as [MessageSearchParams, typeof context];
		const run = async (left: number, lang: I18n) => {
			try {
				const result = await searchMessages(
					lang,
					{contextChannelId: where.channelId, contextGuildId: where.guildId},
					body,
				);
				if (!alive) return;
				if (isIndexing(result)) {
					if (left > 0) timer = setTimeout(() => void run(left - 1, lang), 2500);
					else setFound({...NOTHING, state: 'error'});
					return;
				}
				setFound({state: 'ready', messages: result.messages, total: result.total});
			} catch {
				if (alive) setFound({...NOTHING, state: 'error'});
			}
		};
		setFound((old) => ({...old, state: 'loading'}));
		timer = setTimeout(() => void run(8, i18n), 300);
		return () => {
			alive = false;
			clearTimeout(timer);
		};
	}, [key, i18n]);
	return found;
}

function placeOf(message: Message): string {
	const channel = Channels.getChannel(message.channelId);
	if (!channel) return '';
	if (channel.isThread()) return 'тред';
	return channel.guildId ? `#${channel.name ?? ''}` : 'личный чат';
}

interface Hit {
	id: string;
	group: string;
	node: React.ReactNode;
	open: () => void;
}

function people(): Array<User> {
	const ids = new Set<string>();
	for (const relation of Relationships.getRelationships()) {
		if (relation.type === RelationshipTypes.FRIEND) ids.add(relation.id);
	}
	for (const channel of Channels.dmChannels) {
		if (channel.type === ChannelTypes.DM && channel.recipientIds[0]) ids.add(channel.recipientIds[0]);
	}
	for (const guild of Guilds.getGuilds()) {
		for (const member of GuildMembers.getMembers(guild.id)) ids.add(member.user.id);
	}
	ids.delete(Users.currentUser?.id ?? '');
	return [...ids].map((id) => Users.getUser(id)).filter((user): user is User => Boolean(user));
}

const CHATS = 'Каналы и люди';

function chatHits(q: string): Array<Hit> {
	const hits: Array<Hit> = [];
	const channels = Guilds.getGuilds().flatMap((guild) =>
		Channels.getGuildChannels(guild.id).filter(
			(channel) =>
				channel.type !== ChannelTypes.GUILD_CATEGORY && Permission.can(Permissions.VIEW_CHANNEL, channel),
		),
	);
	for (const channel of channels) {
		const thread = q
			? ChannelThreads.getSidebarThreads(channel.id, null).find((item) => has(item.name, q))
			: undefined;
		const byName = has(channel.name, q);
		if (!byName && !thread) continue;
		hits.push({
			id: channel.id,
			group: CHATS,
			node: (
				<>
					{channel.isVoiceLike() ? <SpeakerHighIcon className={styles.icon} /> : <HashIcon className={styles.icon} />}
					<b>{channel.name}</b>
					{thread && <small>есть тред «{thread.name}»</small>}
				</>
			),
			open: () =>
				thread && !byName ? openThread(thread) : NavigationCommands.selectChannel(channel.guildId!, channel.id),
		});
		if (hits.length === 6) break;
	}
	for (const user of people()
		.filter((item) => has(item.displayName, q) || has(item.username, q))
		.slice(0, 6)) {
		hits.push({
			id: user.id,
			group: CHATS,
			node: (
				<>
					<Avatar user={user} size={24} />
					<b>{user.displayName}</b>
				</>
			),
			open: () => void PrivateChannelCommands.openDMChannel(user.id),
		});
	}
	for (const group of Channels.dmChannels) {
		if (group.type !== ChannelTypes.GROUP_DM) continue;
		const name = ChannelUtils.getDMDisplayName(group);
		if (!has(name, q)) continue;
		hits.push({
			id: group.id,
			group: CHATS,
			node: <b>{name}</b>,
			open: () => NavigationCommands.selectChannel(ME, group.id),
		});
	}
	return hits;
}

export const SearchEverything: React.FC = observer(() => {
	const [query, setQuery] = useState('');
	const [active, setActive] = useState(0);
	const [tasks, setTasks] = useState<ReadonlyArray<TeamDeskTask>>([]);
	const listRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		let alive = true;
		void fetchMyTasks().then((result) => {
			if (alive && typeof result !== 'string') setTasks(result);
		});
		return () => {
			alive = false;
		};
	}, []);
	const q = query.trim();
	const found = useMessageSearch(
		q.length >= 2
			? {
					content: q,
					hitsPerPage: 8,
					page: 1,
					sortBy: 'timestamp',
					sortOrder: 'desc',
					scope: 'open_dms_and_all_guilds',
				}
			: null,
		{},
	);

	const hits = chatHits(q);
	if (q) {
		for (const task of tasks.filter((item) => has(item.title, q) || has(item.key, q)).slice(0, 5)) {
			hits.push({
				id: task.key,
				group: 'Задачи',
				node: (
					<>
						<CheckSquareIcon className={styles.icon} />
						<b>{task.title}</b>
						<em data-status={task.status}>{STATUS_LABEL[task.status] ?? task.status}</em>
					</>
				),
				open: () => window.open(task.url, '_blank', 'noopener'),
			});
		}
		for (const message of found.messages) {
			hits.push({
				id: message.id,
				group: 'Сообщения',
				node: (
					<span className={styles.message}>
						<Avatar user={message.author} size={34} />
						<span>
							<b>{message.author.displayName}</b>{' '}
							<small>
								{placeOf(message)}, {listTime(message.timestamp)}
							</small>
							<span>
								<Highlight text={plain(message.content)} query={q} />
							</span>
						</span>
					</span>
				),
				open: () => goToMessage(message.channelId, message.id),
			});
		}
	}
	const current = Math.min(active, Math.max(0, hits.length - 1));
	const go = (hit: Hit | undefined) => {
		if (!hit) return;
		QuickSwitcher.hide();
		hit.open();
	};
	const onKeyDown = (event: React.KeyboardEvent) => {
		const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
		if (step !== 0 && hits.length > 0) {
			event.preventDefault();
			const next = (current + step + hits.length) % hits.length;
			setActive(next);
			listRef.current?.querySelectorAll('[role=option]')[next]?.scrollIntoView({block: 'nearest'});
		} else if (event.key === 'Enter') {
			event.preventDefault();
			go(hits[current]);
		} else if (event.key === 'Escape') {
			event.preventDefault();
			event.stopPropagation();
			QuickSwitcher.hide();
		}
	};
	return (
		<div className={styles.window} onKeyDown={onKeyDown} data-flx="teamdesk.search-everything">
			<label className={styles.query}>
				<MagnifyingGlassIcon aria-hidden="true" />
				<input
					autoFocus
					value={query}
					placeholder="Поиск по всему"
					aria-label="Поиск по всему"
					role="combobox"
					aria-expanded="true"
					aria-controls="td-search-list"
					aria-activedescendant={hits[current] ? `td-hit-${hits[current].id}` : undefined}
					onChange={(event) => {
						setQuery(event.target.value);
						setActive(0);
					}}
				/>
				<button type="button" onClick={() => QuickSwitcher.hide()}>
					Esc
				</button>
			</label>
			<div className={styles.list} id="td-search-list" role="listbox" aria-label="Результаты" ref={listRef}>
				{hits.map((hit, index) => (
					<div key={`${hit.group}-${hit.id}`} role="presentation">
						{hits[index - 1]?.group !== hit.group && <Section>{hit.group}</Section>}
						<div
							id={`td-hit-${hit.id}`}
							role="option"
							aria-selected={index === current}
							className={styles.hit}
							onClick={() => go(hit)}
							onMouseMove={() => index !== current && setActive(index)}
						>
							{hit.node}
						</div>
					</div>
				))}
				{q.length >= 2 && found.state === 'loading' && <p>Ищу в сообщениях…</p>}
				{found.state === 'error' && <p>Не получилось найти в сообщениях. Попробуйте ещё раз.</p>}
				{q && hits.length === 0 && found.state !== 'loading' && found.state !== 'error' && <p>Ничего не нашлось</p>}
			</div>
		</div>
	);
});

const PERIODS: ReadonlyArray<[string, string]> = [
	['0', 'Дата'],
	['1', 'За сутки'],
	['7', 'За неделю'],
	['30', 'За месяц'],
];

export const ChatSearchPanel: React.FC<{channel: Channel; onClose: () => void}> = observer(({channel, onClose}) => {
	const [query, setQuery] = useState('');
	const [author, setAuthor] = useState('');
	const [files, setFiles] = useState(false);
	const [days, setDays] = useState('0');
	const q = query.trim();
	const filtered = Boolean(author) || files || days !== '0';
	const minId = useMemo(
		() => (days === '0' ? undefined : SnowflakeUtils.fromTimestamp(Date.now() - Number(days) * 86_400_000)),
		[days],
	);
	const found = useMessageSearch(
		q.length >= 2 || filtered
			? {
					...(q ? {content: q} : {}),
					...(author ? {authorId: [author]} : {}),
					...(files ? {has: ['file']} : {}),
					...(minId ? {minId} : {}),
					channelId: [channel.id],
					hitsPerPage: 25,
					page: 1,
					sortBy: 'timestamp',
					sortOrder: 'desc',
					scope: 'current',
				}
			: null,
		{channelId: channel.id, guildId: channel.guildId},
	);
	const authors = (
		channel.guildId
			? GuildMembers.getMembers(channel.guildId).map((member) => member.user)
			: [Users.currentUser, ...channel.recipientIds.map((id) => Users.getUser(id))]
	).filter((user): user is User => Boolean(user));
	const reset = () => {
		setAuthor('');
		setFiles(false);
		setDays('0');
	};
	const place = channel.guildId ? `#${channel.name ?? ''}` : ChannelUtils.getDMDisplayName(channel);
	return (
		<aside className={styles.panel} aria-label="Поиск в чате" data-flx="teamdesk.chat-search">
			<header>
				<h2>
					Поиск <small>· {place}</small>
				</h2>
				<button type="button" aria-label="Закрыть поиск" onClick={onClose}>
					<XIcon />
				</button>
			</header>
			<div className={styles.controls}>
				<label className={styles.field}>
					<MagnifyingGlassIcon aria-hidden="true" />
					<input
						autoFocus
						value={query}
						placeholder="Что найти"
						aria-label="Что найти"
						onChange={(event) => setQuery(event.target.value)}
						onKeyDown={(event) => {
							if (event.key !== 'Escape') return;
							event.stopPropagation();
							onClose();
						}}
					/>
				</label>
				<div className={styles.chips}>
					<button type="button" aria-pressed={!filtered} onClick={reset}>
						Все{found.state === 'ready' && !filtered ? ` ${found.total}` : ''}
					</button>
					<select
						aria-label="От кого"
						data-on={Boolean(author)}
						value={author}
						onChange={(event) => setAuthor(event.target.value)}
					>
						<option value="">От кого</option>
						{authors.map((user) => (
							<option key={user.id} value={user.id}>
								{user.displayName}
							</option>
						))}
					</select>
					<button type="button" aria-pressed={files} onClick={() => setFiles(!files)}>
						Файлы
					</button>
					<select
						aria-label="Дата"
						data-on={days !== '0'}
						value={days}
						onChange={(event) => setDays(event.target.value)}
					>
						{PERIODS.map(([value, label]) => (
							<option key={value} value={value}>
								{label}
							</option>
						))}
					</select>
				</div>
			</div>
			<div className={styles.results}>
				{found.messages.map((message) => (
					<button key={message.id} type="button" onClick={() => goToMessage(message.channelId, message.id)}>
						<Avatar user={message.author} size={32} />
						<span>
							<b>{message.author.displayName}</b> <small>{listTime(message.timestamp)}</small>
							<span>
								{message.content ? (
									<Highlight text={plain(message.content)} query={q} />
								) : (
									message.attachments.map((file) => file.filename).join(', ') || 'Вложение'
								)}
							</span>
						</span>
					</button>
				))}
				{found.state === 'loading' && found.messages.length === 0 && <p>Ищу…</p>}
				{found.state === 'error' && <p>Не получилось найти. Проверьте связь и попробуйте ещё раз.</p>}
				{found.state === 'ready' && found.messages.length === 0 && <p>Ничего не нашлось</p>}
			</div>
		</aside>
	);
});
