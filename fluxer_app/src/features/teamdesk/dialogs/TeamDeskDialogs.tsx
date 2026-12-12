// SPDX-License-Identifier: AGPL-3.0-or-later
// Windows of the approved design: new channel (18), invite (19), channel settings (20, 32), new message (30).

import * as Modal from '@app/features/app/components/dialogs/Modal';
import RuntimeConfig from '@app/features/app/state/RuntimeConfig';
import * as ChannelCommands from '@app/features/channel/commands/ChannelCommands';
import * as PrivateChannelCommands from '@app/features/channel/commands/PrivateChannelCommands';
import type {Channel} from '@app/features/channel/models/Channel';
import Channels from '@app/features/channel/state/Channels';
import {getCreateDmRestriction} from '@app/features/channel/utils/CreateDMModalUtils';
import * as InviteCommands from '@app/features/invite/commands/InviteCommands';
import GuildMembers from '@app/features/member/state/GuildMembers';
import * as MessageCommands from '@app/features/messaging/commands/MessageCommands';
import * as NavigationCommands from '@app/features/navigation/commands/NavigationCommands';
import Presence from '@app/features/presence/state/Presence';
import Relationships from '@app/features/relationship/state/Relationships';
import styles from '@app/features/teamdesk/dialogs/TeamDeskDialogs.module.css';
import {Btn, Choice, IconBtn, Switch, TextField} from '@app/features/teamdesk/ui/TeamDeskUI';
import * as ModalCommands from '@app/features/ui/commands/ModalCommands';
import {modal} from '@app/features/ui/commands/ModalCommands';
import * as TextCopyCommands from '@app/features/ui/commands/TextCopyCommands';
import {Avatar} from '@app/features/ui/components/Avatar';
import * as UserGuildSettingsCommands from '@app/features/user/commands/UserGuildSettingsCommands';
import type {User} from '@app/features/user/models/User';
import UserGuildSettings from '@app/features/user/state/UserGuildSettings';
import Users from '@app/features/user/state/Users';
import {ME} from '@fluxer/constants/src/AppConstants';
import {ChannelTypes, Permissions} from '@fluxer/constants/src/ChannelConstants';
import {StatusTypes} from '@fluxer/constants/src/StatusConstants';
import {RelationshipTypes, UserNotificationSettings} from '@fluxer/constants/src/UserConstants';
import * as SnowflakeUtils from '@fluxer/snowflake/src/SnowflakeUtils';
import {useLingui} from '@lingui/react/macro';
import {
	ChatCircleTextIcon,
	CheckIcon,
	CopyIcon,
	MagnifyingGlassIcon,
	SpeakerHighIcon,
	TrashIcon,
	XIcon,
} from '@phosphor-icons/react';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect, useState} from 'react';

const close = () => ModalCommands.pop();
const FAILED = 'Не получилось. Проверьте связь и попробуйте ещё раз.';

/** Frame shared by all TeamDesk windows. */
export const Dialog: React.FC<{
	title: string;
	width?: number;
	error?: string | null;
	footer?: React.ReactNode;
	onSubmit?: () => void;
	children: React.ReactNode;
}> = ({title, width = 480, error, footer, onSubmit, children}) => (
	<Modal.Root size="small" centered className={styles.root} data-flx="teamdesk.dialog">
		<Modal.ScreenReaderLabel text={title} />
		<form
			className={styles.dialog}
			style={{width: `min(${width}px, calc(100vw - 24px))`}}
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit?.();
			}}
		>
			<header>
				<h2>{title}</h2>
				<button type="button" aria-label="Закрыть" onClick={close}>
					<XIcon />
				</button>
			</header>
			<div className={styles.body}>
				{children}
				{error && (
					<p className={styles.error} role="alert">
						{error}
					</p>
				)}
			</div>
			{footer && <footer>{footer}</footer>}
		</form>
	</Modal.Root>
);

/** One action at a time: shows progress on the button and an error in the window. */
function useAction(): {busy: boolean; error: string | null; run: (action: () => Promise<void>) => void} {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const run = (action: () => Promise<void>) => {
		if (busy) return;
		setBusy(true);
		setError(null);
		action()
			.catch(() => setError(FAILED))
			.finally(() => setBusy(false));
	};
	return {busy, error, run};
}

const online = (user: User): boolean => Presence.getStatus(user.id) !== StatusTypes.OFFLINE;

const PeoplePicker: React.FC<{people: ReadonlyArray<User>; picked: ReadonlyArray<string>; onToggle: (id: string) => void}> =
	observer(({people, picked, onToggle}) => (
		<div className={styles.people}>
			{people.map((user) => (
				<label key={user.id}>
					<Avatar user={user} size={34} status={Presence.getStatus(user.id)} />
					<span>
						<b>{user.displayName}</b>
						<small>{online(user) ? 'в сети' : 'не в сети'}</small>
					</span>
					<input type="checkbox" checked={picked.includes(user.id)} onChange={() => onToggle(user.id)} />
					<i aria-hidden="true">
						<CheckIcon weight="bold" />
					</i>
				</label>
			))}
			{people.length === 0 && <p className={styles.quiet}>Никого не нашлось</p>}
		</div>
	));

/** Friends and people I already write to, without bots and myself. */
function contacts(): Array<User> {
	const ids = new Set<string>();
	for (const relation of Relationships.getRelationships()) {
		if (relation.type === RelationshipTypes.FRIEND) ids.add(relation.id);
	}
	for (const channel of Channels.dmChannels) if (channel.recipientIds.length === 1) ids.add(channel.recipientIds[0]!);
	return [...ids]
		.map((id) => Users.getUser(id))
		.filter((user): user is User => user !== undefined && !user.bot && !user.system)
		.sort((a, b) => Number(online(b)) - Number(online(a)) || a.displayName.localeCompare(b.displayName));
}

const matching = (people: ReadonlyArray<User>, query: string) => {
	const words = query.trim().toLowerCase();
	return people.filter((user) => `${user.displayName} ${user.username}`.toLowerCase().includes(words));
};
const toggled = (list: ReadonlyArray<string>, id: string) =>
	list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

export const NewMessageDialog: React.FC<{
	initialSelectedUserIds?: Array<string>;
	duplicateExcludeChannelId?: string;
}> = observer(({initialSelectedUserIds}) => {
	const [query, setQuery] = useState('');
	const [picked, setPicked] = useState<ReadonlyArray<string>>(initialSelectedUserIds ?? []);
	const [name, setName] = useState('');
	const {busy, error, run} = useAction();
	const restricted = getCreateDmRestriction(Users.currentUser);
	const group = picked.length > 1;
	const toggle = (id: string) => {
		setPicked(toggled(picked, id));
		setQuery('');
	};
	const submit = () =>
		run(async () => {
			if (!group) {
				await PrivateChannelCommands.openDMChannel(picked[0]!);
				close();
				return;
			}
			const channel = await PrivateChannelCommands.createGroupDM([...picked]);
			if (name.trim()) await ChannelCommands.update(channel.id, {name: name.trim()});
			NavigationCommands.selectChannel(ME, channel.id);
			close();
		});
	return (
		<Dialog
			title="Новое сообщение"
			error={restricted ? 'Сейчас вы не можете начинать новые чаты.' : error}
			onSubmit={() => picked.length > 0 && !restricted && submit()}
			footer={
				<>
					<Btn onClick={close}>Отмена</Btn>
					<Btn kind="primary" type="submit" disabled={busy || picked.length === 0 || Boolean(restricted)}>
						{group ? 'Создать группу' : 'Написать'}
					</Btn>
				</>
			}
		>
			<label className={styles.to}>
				Кому:
				{picked.map((id) => {
					const user = Users.getUser(id);
					return user ? (
						<button key={id} type="button" aria-label={`Убрать: ${user.displayName}`} onClick={() => toggle(id)}>
							<Avatar user={user} size={24} />
							{user.displayName}
						</button>
					) : null;
				})}
				<input autoFocus value={query} aria-label="Имя" onChange={(event) => setQuery(event.target.value)} />
			</label>
			<PeoplePicker people={matching(contacts(), query)} picked={picked} onToggle={toggle} />
			{group && <TextField label="Название группы" value={name} maxLength={100} placeholder="Необязательно" onChange={setName} />}
		</Dialog>
	);
});

export const NewChannelDialog: React.FC<{guildId: string; parentId?: string | null}> = ({guildId, parentId}) => {
	const [voice, setVoice] = useState(false);
	const [name, setName] = useState('');
	const [topic, setTopic] = useState('');
	const [closed, setClosed] = useState(false);
	const {busy, error, run} = useAction();
	const submit = () =>
		run(async () => {
			const siblings = Channels.getGuildChannels(guildId);
			const type = voice ? ChannelTypes.GUILD_VOICE : ChannelTypes.GUILD_TEXT;
			const me = Users.currentUser?.id;
			const channel = await ChannelCommands.create(guildId, {
				name: name.trim(),
				url: null,
				type,
				parent_id: parentId ?? siblings.find((item) => item.type === type)?.parentId ?? null,
				bitrate: null,
				user_limit: null,
				voice_connection_limit: null,
				permission_overwrites: closed
					? [
							{id: guildId, type: 0, allow: '0', deny: Permissions.VIEW_CHANNEL.toString()},
							...(me ? [{id: me, type: 1 as const, allow: Permissions.VIEW_CHANNEL.toString(), deny: '0'}] : []),
						]
					: undefined,
			});
			if (topic.trim()) await ChannelCommands.update(channel.id, {topic: topic.trim()});
			close();
			if (!voice) NavigationCommands.selectChannel(guildId, channel.id);
		});
	return (
		<Dialog
			title="Новый канал"
			error={error}
			onSubmit={() => name.trim() && submit()}
			footer={
				<>
					<Btn onClick={close}>Отмена</Btn>
					<Btn kind="primary" type="submit" disabled={busy || !name.trim()}>
						Создать канал
					</Btn>
				</>
			}
		>
			<div className={styles.kinds} role="radiogroup" aria-label="Тип канала">
				<button type="button" role="radio" aria-checked={!voice} onClick={() => setVoice(false)}>
					<ChatCircleTextIcon aria-hidden="true" />
					<b>Текстовый</b>
					<small>Сообщения, файлы, треды</small>
				</button>
				<button type="button" role="radio" aria-checked={voice} onClick={() => setVoice(true)}>
					<SpeakerHighIcon aria-hidden="true" />
					<b>Голосовой</b>
					<small>Созвоны и показ экрана</small>
				</button>
			</div>
			<TextField label="Название" autoFocus value={name} maxLength={100} placeholder="маркетинг" onChange={setName} />
			<TextField label="О чём канал" value={topic} maxLength={1024} placeholder="Необязательно" onChange={setTopic} />
			<Switch label="Закрытый канал" hint="Видят только те, кого добавите" checked={closed} onChange={setClosed} />
		</Dialog>
	);
};

const DeleteChannelDialog: React.FC<{channel: Channel}> = ({channel}) => {
	const {busy, error, run} = useAction();
	return (
		<Dialog
			title={`Удалить канал «${channel.name ?? ''}»?`}
			width={420}
			error={error}
			footer={
				<>
					<Btn onClick={close}>Отмена</Btn>
					<Btn
						kind="danger"
						disabled={busy}
						onClick={() =>
							run(async () => {
								await ChannelCommands.remove(channel.id);
								close();
							})
						}
					>
						Удалить
					</Btn>
				</>
			}
		>
			<p className={styles.text}>Все сообщения и файлы канала пропадут у всех. Вернуть их будет нельзя.</p>
		</Dialog>
	);
};

type SettingsTab = 'general' | 'access' | 'notifications';
const VIEW = Permissions.VIEW_CHANNEL;

export const ChannelSettingsDialog: React.FC<{channelId: string}> = observer(({channelId}) => {
	const channel = Channels.getChannel(channelId);
	const guildId = channel?.guildId ?? '';
	const overwrites = channel?.permissionOverwrites ?? {};
	const everyone = overwrites[guildId];
	const wasClosed = everyone ? (everyone.deny & VIEW) !== 0n : false;
	const allowedBefore = Object.values(overwrites)
		.filter((item) => item.type === 1 && (item.allow & VIEW) !== 0n)
		.map((item) => item.id);
	const [tab, setTab] = useState<SettingsTab>('general');
	const [name, setName] = useState(channel?.name ?? '');
	const [topic, setTopic] = useState(channel?.topic ?? '');
	const [slow, setSlow] = useState((channel?.rateLimitPerUser ?? 0) > 0);
	const [closed, setClosed] = useState(wasClosed);
	const [people, setPeople] = useState<ReadonlyArray<string>>(allowedBefore);
	const [adding, setAdding] = useState(false);
	const {busy, error, run} = useAction();
	if (!channel) return null;
	const text = channel.type === ChannelTypes.GUILD_TEXT;
	const members = GuildMembers.getMembers(guildId)
		.map((member) => Users.getUser(member.user.id))
		.filter((user): user is User => user !== undefined);
	const overrides = UserGuildSettings.getSettingsForScope(guildId)?.channel_overrides as
		| Record<string, {message_notifications?: number}>
		| undefined;
	const level = overrides?.[channelId]?.message_notifications;
	const notify =
		level === UserNotificationSettings.ALL_MESSAGES
			? 'all'
			: level === UserNotificationSettings.ONLY_MENTIONS
				? 'mentions'
				: level === UserNotificationSettings.NO_MESSAGES
					? 'none'
					: 'default';
	const accessChanged =
		closed !== wasClosed || people.length !== allowedBefore.length || people.some((id) => !allowedBefore.includes(id));
	const save = () =>
		run(async () => {
			await ChannelCommands.update(channelId, {
				name: name.trim(),
				...(text ? {topic: topic.trim() || null, rate_limit_per_user: slow ? channel.rateLimitPerUser || 60 : 0} : {}),
			});
			if (accessChanged) {
				const kept = Object.values(overwrites)
					.filter((item) => item.id !== guildId && !(item.type === 1 && allowedBefore.includes(item.id)))
					.map((item) => ({id: item.id, type: item.type as 0 | 1, allow: item.allow.toString(), deny: item.deny.toString()}));
				const closedDeny = (everyone?.deny ?? 0n) | VIEW;
				const openDeny = (everyone?.deny ?? 0n) & ~VIEW;
				await ChannelCommands.updatePermissionOverwrites(channelId, [
					...kept,
					{
						id: guildId,
						type: 0,
						allow: ((everyone?.allow ?? 0n) & ~VIEW).toString(),
						deny: (closed ? closedDeny : openDeny).toString(),
					},
					...(closed
						? people.map((id) => ({
								id,
								type: 1 as const,
								allow: ((overwrites[id]?.allow ?? 0n) | VIEW).toString(),
								deny: ((overwrites[id]?.deny ?? 0n) & ~VIEW).toString(),
							}))
						: []),
				]);
			}
			close();
		});
	const tabs: ReadonlyArray<[SettingsTab, string]> = [
		['general', 'Общее'],
		['access', 'Доступ'],
		['notifications', 'Уведомления'],
	];
	const access = (
		<Switch
			label="Закрытый канал"
			hint={closed ? 'Видят только люди из списка' : 'Видят только те, кого добавите'}
			checked={closed}
			onChange={(on) => {
				setClosed(on);
				const me = Users.currentUser?.id;
				if (on && me && !people.includes(me)) setPeople([me, ...people]);
			}}
		/>
	);
	return (
		<Dialog
			title={`Канал «${channel.name ?? ''}»`}
			width={540}
			error={error}
			onSubmit={() => name.trim() && save()}
			footer={
				<>
					<Btn onClick={close}>Отмена</Btn>
					<Btn kind="primary" type="submit" disabled={busy || !name.trim()}>
						Сохранить
					</Btn>
				</>
			}
		>
			<div className={styles.tabs}>
				{tabs.map(([id, label]) => (
					<button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
						{label}
					</button>
				))}
			</div>
			{tab === 'general' && (
				<>
					<TextField label="Название" value={name} maxLength={100} onChange={setName} />
					{text && <TextField label="О чём канал" value={topic} maxLength={1024} placeholder="Необязательно" onChange={setTopic} />}
					{access}
					{text && (
						<Switch label="Медленный режим" hint="Не чаще одного сообщения в минуту" checked={slow} onChange={setSlow} />
					)}
					<button
						type="button"
						className={styles.delete}
						onClick={() => {
							close();
							ModalCommands.push(modal(() => <DeleteChannelDialog channel={channel} />));
						}}
					>
						<TrashIcon aria-hidden="true" />
						Удалить канал
					</button>
				</>
			)}
			{tab === 'access' && (
				<>
					{access}
					{closed && (
						<>
							<div className={styles.listHead}>
								<span>Кто видит канал, {people.length}</span>
								<button type="button" onClick={() => setAdding(!adding)}>
									{adding ? 'Готово' : 'Добавить'}
								</button>
							</div>
							{adding ? (
								<PeoplePicker people={members} picked={people} onToggle={(id) => setPeople(toggled(people, id))} />
							) : (
								<div className={styles.people}>
									{people.map((id) => {
										const user = Users.getUser(id);
										if (!user) return null;
										const me = id === Users.currentUser?.id;
										return (
											<div key={id}>
												<Avatar user={user} size={34} status={Presence.getStatus(id)} />
												<span>
													<b>{user.displayName}</b>
													<small>{me ? 'это вы' : 'может писать'}</small>
												</span>
												{!me && (
													<IconBtn label={`Убрать: ${user.displayName}`} onClick={() => setPeople(toggled(people, id))}>
														<XIcon />
													</IconBtn>
												)}
											</div>
										);
									})}
								</div>
							)}
						</>
					)}
				</>
			)}
			{tab === 'notifications' && (
				<Choice
					label="О чём уведомлять в этом канале"
					value={notify}
					onChange={(value: 'default' | 'all' | 'mentions' | 'none') =>
						UserGuildSettingsCommands.updateMessageNotifications(
							guildId,
							{
								default: UserNotificationSettings.INHERIT,
								all: UserNotificationSettings.ALL_MESSAGES,
								mentions: UserNotificationSettings.ONLY_MENTIONS,
								none: UserNotificationSettings.NO_MESSAGES,
							}[value],
							channelId,
						)
					}
					options={[
						{value: 'default', label: 'Как в общих настройках'},
						{value: 'all', label: 'Все сообщения'},
						{value: 'mentions', label: 'Только упоминания'},
						{value: 'none', label: 'Ничего'},
					]}
				/>
			)}
		</Dialog>
	);
});

export const InviteDialog: React.FC<{channelId: string}> = observer(({channelId}) => {
	const {i18n} = useLingui();
	const channel = Channels.getChannel(channelId);
	const guildId = channel?.guildId ?? '';
	const [link, setLink] = useState<string | null>(null);
	const [linkError, setLinkError] = useState(false);
	const [query, setQuery] = useState('');
	const [picked, setPicked] = useState<ReadonlyArray<string>>([]);
	const [copied, setCopied] = useState(false);
	const {busy, error, run} = useAction();
	useEffect(() => {
		let alive = true;
		InviteCommands.create(channelId)
			.then((invite) => alive && setLink(`${RuntimeConfig.inviteEndpoint}/${invite.code}`))
			.catch(() => alive && setLinkError(true));
		return () => {
			alive = false;
		};
	}, [channelId]);
	const outside = contacts().filter((user) => !GuildMembers.getMember(guildId, user.id));
	const send = () =>
		run(async () => {
			for (const id of picked) {
				const dm = await PrivateChannelCommands.ensureDMChannel(id);
				await MessageCommands.send(dm, {content: link!, nonce: SnowflakeUtils.fromTimestamp(Date.now())});
			}
			close();
		});
	return (
		<Dialog
			title="Пригласить в TeamDesk"
			error={linkError ? 'Не получилось создать ссылку. Закройте окно и попробуйте ещё раз.' : error}
			onSubmit={() => picked.length > 0 && link && send()}
			footer={
				<>
					<Btn onClick={close}>Отмена</Btn>
					<Btn kind="primary" type="submit" disabled={busy || picked.length === 0 || !link}>
						{picked.length > 0 ? `Пригласить ${picked.length}` : 'Пригласить'}
					</Btn>
				</>
			}
		>
			<label className={styles.search}>
				<MagnifyingGlassIcon aria-hidden="true" />
				<input value={query} placeholder="Имя" aria-label="Имя" onChange={(event) => setQuery(event.target.value)} />
			</label>
			{outside.length > 0 ? (
				<PeoplePicker people={matching(outside, query)} picked={picked} onToggle={(id) => setPicked(toggled(picked, id))} />
			) : (
				<p className={styles.quiet}>Все ваши контакты уже здесь. Остальным отправьте ссылку.</p>
			)}
			<div className={styles.link}>
				<span>{link?.replace(/^https?:\/\//, '') ?? (linkError ? 'Ссылки нет' : 'Создаю ссылку…')}</span>
				<Btn
					disabled={!link}
					onClick={() => {
						void TextCopyCommands.copy(i18n, link!, true);
						setCopied(true);
					}}
				>
					<CopyIcon />
					{copied ? 'Скопировано' : 'Скопировать'}
				</Btn>
			</div>
		</Dialog>
	);
});
