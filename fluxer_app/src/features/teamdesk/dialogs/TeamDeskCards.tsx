// SPDX-License-Identifier: AGPL-3.0-or-later
// Person card (16), "create task" from a message (17), empty channel (04), incoming call (07).

import {GroupDMAvatar} from '@app/features/app/components/shared/GroupDMAvatar';
import Messages from '@app/features/messaging/state/MessagingMessages';
import type {MenuItemType} from '@app/features/ui/menu_bottom_sheet/MenuBottomSheet';
import * as PrivateChannelCommands from '@app/features/channel/commands/PrivateChannelCommands';
import type {Channel} from '@app/features/channel/models/Channel';
import Channels from '@app/features/channel/state/Channels';
import * as ChannelUtils from '@app/features/channel/utils/ChannelUtils';
import * as NavigationCommands from '@app/features/navigation/commands/NavigationCommands';
import Permission from '@app/features/permissions/state/Permission';
import Presence from '@app/features/presence/state/Presence';
import * as RelationshipCommands from '@app/features/relationship/commands/RelationshipCommands';
import Relationships from '@app/features/relationship/state/Relationships';
import styles from '@app/features/teamdesk/dialogs/TeamDeskCards.module.css';
import {ChannelSettingsDialog, Dialog, InviteDialog} from '@app/features/teamdesk/dialogs/TeamDeskDialogs';
import {createTaskFromMessage} from '@app/features/teamdesk/TeamDeskTasks';
import {Btn, IconBtn, TextField} from '@app/features/teamdesk/ui/TeamDeskUI';
import {DMContextMenu} from '@app/features/ui/action_menu/DMContextMenu';
import {MenuGroup} from '@app/features/ui/action_menu/MenuGroup';
import {MenuItem} from '@app/features/ui/action_menu/MenuItem';
import * as ContextMenuCommands from '@app/features/ui/commands/ContextMenuCommands';
import * as ModalCommands from '@app/features/ui/commands/ModalCommands';
import {modal} from '@app/features/ui/commands/ModalCommands';
import {Avatar} from '@app/features/ui/components/Avatar';
import type {User} from '@app/features/user/models/User';
import Users from '@app/features/user/state/Users';
import * as CallUtils from '@app/features/voice/utils/CallUtils';
import {ME} from '@fluxer/constants/src/AppConstants';
import {ChannelTypes, Permissions} from '@fluxer/constants/src/ChannelConstants';
import {StatusTypes} from '@fluxer/constants/src/StatusConstants';
import {RelationshipTypes} from '@fluxer/constants/src/UserConstants';
import {useLingui} from '@lingui/react/macro';
import {
	BookmarkSimpleIcon,
	ChatCircleTextIcon,
	CheckSquareIcon,
	CopyIcon,
	DotsThreeIcon,
	PencilSimpleIcon,
	PhoneIcon,
	PushPinIcon,
	TrashIcon,
	ArrowBendUpLeftIcon,
	UserPlusIcon,
	VideoCameraIcon,
} from '@phosphor-icons/react';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useState} from 'react';

const close = () => ModalCommands.pop();

export const PersonCard: React.FC<{user: User; bio?: string | null; onClose: () => void; onEdit?: () => void}> = observer(
	({user, bio, onClose, onEdit}) => {
		const {i18n} = useLingui();
		const status = Presence.getStatus(user.id);
		const note = Presence.getCustomStatus(user.id)?.text;
		const relation = Relationships.getRelationship(user.id)?.type;
		const call = async (kind: 'voice' | 'video') => {
			onClose();
			const channelId = await PrivateChannelCommands.ensureDMChannel(user.id);
			NavigationCommands.selectChannel(ME, channelId);
			await CallUtils.requestStartCall(i18n, channelId, {kind});
		};
		const more = async (event: React.MouseEvent) => {
			const {clientX, clientY} = event;
			const channel = Channels.getChannel(await PrivateChannelCommands.ensureDMChannel(user.id));
			onClose();
			if (!channel) return;
			ContextMenuCommands.openAtPoint({x: clientX, y: clientY}, ({onClose: closeMenu}) => (
				<DMContextMenu channel={channel} recipient={user} onClose={closeMenu} />
			));
		};
		return (
			<div className={styles.person} data-flx="teamdesk.person-card">
				<div className={styles.cover} />
				<div className={styles.face}>
					<Avatar user={user} size={80} status={status} />
				</div>
				<h3>{user.displayName}</h3>
				<p>{status === StatusTypes.OFFLINE ? 'не в сети' : 'в сети'}</p>
				<div className={styles.actions}>
					{onEdit ? (
						<Btn kind="primary" onClick={onEdit}>
							<PencilSimpleIcon />
							Изменить профиль
						</Btn>
					) : (
						<>
							<Btn
								kind="primary"
								onClick={() => {
									onClose();
									void PrivateChannelCommands.openDMChannel(user.id);
								}}
							>
								<ChatCircleTextIcon />
								Написать
							</Btn>
							{!user.bot && (
								<>
									<IconBtn label="Позвонить" onClick={() => void call('voice')}>
										<PhoneIcon />
									</IconBtn>
									<IconBtn label="Позвонить с видео" onClick={() => void call('video')}>
										<VideoCameraIcon />
									</IconBtn>
								</>
							)}
							{relation === undefined && !user.bot && (
								<IconBtn label="Добавить в друзья" onClick={() => void RelationshipCommands.sendFriendRequest(user.id)}>
									<UserPlusIcon />
								</IconBtn>
							)}
							<IconBtn label="Ещё" onClick={(event) => void more(event)}>
								<DotsThreeIcon weight="bold" />
							</IconBtn>
						</>
					)}
				</div>
				{relation === RelationshipTypes.BLOCKED && (
					<div className={styles.info}>
						<small>Вы заблокировали этого человека</small>
					</div>
				)}
				{note && (
					<div className={styles.info}>
						<small>Статус</small>
						{note}
					</div>
				)}
				{bio && (
					<div className={styles.info}>
						<small>О себе</small>
						{bio}
					</div>
				)}
			</div>
		);
	},
);

const CreateTaskDialog: React.FC<{text: string; link: string}> = ({text, link}) => {
	const [title, setTitle] = useState(text.replace(/\s+/g, ' ').trim().slice(0, 200));
	const [state, setState] = useState<'idle' | 'busy' | 'signed-out' | 'error'>('idle');
	const [created, setCreated] = useState<{key: string; url: string} | null>(null);
	const submit = async () => {
		setState('busy');
		const result = await createTaskFromMessage(title.trim(), `${text}\n\nИз мессенджера: ${link}`);
		if (typeof result === 'string') setState(result);
		else {
			setCreated(result);
			setState('idle');
		}
	};
	if (created) {
		return (
			<Dialog
				title="Задача создана"
				width={420}
				footer={
					<>
						<Btn onClick={close}>Закрыть</Btn>
						<Btn kind="primary" onClick={() => window.open(created.url, '_blank', 'noopener')}>
							Открыть {created.key}
						</Btn>
					</>
				}
			>
				<p className={styles.text}>
					<code>{created.key}</code> {title}
				</p>
			</Dialog>
		);
	}
	return (
		<Dialog
			title="Новая задача"
			error={
				state === 'signed-out'
					? 'Войдите в TeamDesk в этом браузере и попробуйте ещё раз.'
					: state === 'error'
						? 'Не получилось создать задачу. Попробуйте ещё раз.'
						: null
			}
			onSubmit={() => title.trim().length >= 3 && state !== 'busy' && void submit()}
			footer={
				<>
					<Btn onClick={close}>Отмена</Btn>
					<Btn kind="primary" type="submit" disabled={state === 'busy' || title.trim().length < 3}>
						Создать задачу
					</Btn>
				</>
			}
		>
			<TextField label="Название" autoFocus value={title} maxLength={200} onChange={setTitle} />
			<p className={styles.text}>Текст сообщения попадёт в описание. Исполнителя и срок TeamDesk подберёт сам.</p>
		</Dialog>
	);
};

/** The approved message menu: eight plain actions instead of twenty. */
export const MessageMenuItems: React.FC<{
	items: ReadonlyMap<string | undefined, MenuItemType>;
	text: string;
	link: string;
	onClose: () => void;
}> = ({items, text, link, onClose}) => {
	const rows: ReadonlyArray<[string, string, React.ReactNode]> = [
		['reply', 'Ответить', <ArrowBendUpLeftIcon key="i" size={18} />],
		['create_thread', 'Открыть тред', <ChatCircleTextIcon key="i" size={18} />],
		['task', 'Создать задачу', <CheckSquareIcon key="i" size={18} />],
		['message_pin', /откреп|unpin/i.test(String(items.get('message_pin')?.label)) ? 'Открепить' : 'Закрепить', <PushPinIcon key="i" size={18} />],
		['message_bookmark', /удал|убра|remove/i.test(String(items.get('message_bookmark')?.label)) ? 'Убрать из сохранённых' : 'Сохранить', <BookmarkSimpleIcon key="i" size={18} />],
		['copy_message', 'Скопировать текст', <CopyIcon key="i" size={18} />],
		['edit', 'Изменить', <PencilSimpleIcon key="i" size={18} />],
	];
	const remove = items.get('message_delete');
	return (
		<MenuGroup>
			{rows.map(([id, label, icon]) => {
				if (id === 'task') {
					if (!text.trim()) return null;
					return (
						<MenuItem
							key={id}
							icon={icon}
							onClick={() => {
								onClose();
								ModalCommands.push(modal(() => <CreateTaskDialog text={text} link={link} />));
							}}
						>
							{label}
						</MenuItem>
					);
				}
				const item = items.get(id);
				if (!item) return null;
				return (
					<MenuItem key={id} icon={icon} disabled={item.disabled} closeOnSelect={item.closeOnSelect} onClick={item.onClick}>
						{label}
					</MenuItem>
				);
			})}
			{remove && (
				<MenuItem icon={<TrashIcon size={18} />} danger onClick={remove.onClick}>
					Удалить
				</MenuItem>
			)}
		</MenuGroup>
	);
};

export const EmptyChannel: React.FC<{channel: Channel}> = observer(({channel}) => {
	const started = Boolean(Messages.getCachedMessages(channel.id)?.newest());
	const canInvite = Permission.can(Permissions.CREATE_INSTANT_INVITE, channel);
	const canEdit = Permission.can(Permissions.MANAGE_CHANNELS, channel);
	if (started) return null;
	return (
		<div className={styles.empty} data-flx="teamdesk.empty-channel">
			<span aria-hidden="true">#</span>
			<h2>Это начало канала «{channel.name}»</h2>
			<p>{channel.topic || 'Напишите первое сообщение или пригласите людей.'}</p>
			<div>
				{canInvite && (
					<Btn kind="primary" onClick={() => ModalCommands.push(modal(() => <InviteDialog channelId={channel.id} />))}>
						<UserPlusIcon />
						Пригласить людей
					</Btn>
				)}
				{canEdit && !channel.topic && (
					<Btn onClick={() => ModalCommands.push(modal(() => <ChannelSettingsDialog channelId={channel.id} />))}>
						Добавить описание
					</Btn>
				)}
			</div>
		</div>
	);
});

export const IncomingCallCard: React.FC<{
	channel: Channel;
	caller: User | null;
	video: boolean;
	onAccept: (withVideo: boolean) => void;
	onDecline: () => void;
}> = observer(({channel, caller, video, onAccept, onDecline}) => {
	const name = ChannelUtils.getDMDisplayName(channel);
	const person = caller ?? (channel.recipientIds[0] ? Users.getUser(channel.recipientIds[0]) : undefined);
	return (
		<div className={styles.veil} data-flx="teamdesk.incoming-call">
			<div className={styles.ring} role="alertdialog" aria-label={`${name} звонит вам`}>
				<div className={styles.ringFace}>{channel.type === ChannelTypes.GROUP_DM ? (
						<GroupDMAvatar channel={channel} size={80} />
					) : (
						person && <Avatar user={person} size={84} />
					)}</div>
				<h3>{name}</h3>
				<p>{video ? 'звонит вам, видеозвонок' : 'звонит вам'}</p>
				<div className={styles.ringActions}>
					<button type="button" className={styles.no} onClick={onDecline}>
						<PhoneIcon weight="fill" />
						<small>Отклонить</small>
					</button>
					<button type="button" onClick={() => onAccept(false)}>
						<PhoneIcon weight="fill" />
						<small>Голосом</small>
					</button>
					<button type="button" onClick={() => onAccept(true)}>
						<VideoCameraIcon weight="fill" />
						<small>С видео</small>
					</button>
				</div>
				<button
					type="button"
					className={styles.ringReply}
					onClick={() => {
						onDecline();
						NavigationCommands.selectChannel(ME, channel.id);
					}}
				>
					Ответить сообщением
				</button>
			</div>
		</div>
	);
});

export const ChatStart: React.FC<{children: React.ReactNode}> = ({children}) => <p className={styles.start}>{children}</p>;
