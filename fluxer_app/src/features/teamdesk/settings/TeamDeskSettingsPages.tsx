// SPDX-License-Identifier: AGPL-3.0-or-later
// The nine settings screens of the approved design (brand/screens 21-26, 33-35).

import * as AccessibilityCommands from '@app/features/accessibility/commands/AccessibilityCommands';
import Accessibility, {DMMessagePreviewMode} from '@app/features/accessibility/state/Accessibility';
import * as AuthSessionCommands from '@app/features/auth/commands/AuthSessionCommands';
import AuthSessionState from '@app/features/auth/state/AuthSession';
import Guilds from '@app/features/guild/state/Guilds';
import Spellcheck from '@app/features/messaging/state/Spellcheck';
import * as NotificationUtils from '@app/features/notification/utils/NotificationUtils';
import {currentInstanceTarget} from '@app/features/platform/transport/InstanceHTTP';
import * as RelationshipCommands from '@app/features/relationship/commands/RelationshipCommands';
import Relationships from '@app/features/relationship/state/Relationships';
import styles from '@app/features/teamdesk/settings/TeamDeskSettings.module.css';
import {
	getActivePalette,
	PALETTE_INFO,
	setPalette,
	TEAMDESK_PALETTES,
	type TeamDeskPalette,
} from '@app/features/teamdesk/TeamDeskPalette';
import TeamDeskPrefs, {type TeamDeskNotify} from '@app/features/teamdesk/TeamDeskPrefs';
import {TEAMDESK_ORIGIN} from '@app/features/teamdesk/TeamDeskTasks';
import {Btn, Card, Choice, Field, IconTile, Logo, SelectField, Switch, TextField, Title} from '@app/features/teamdesk/ui/TeamDeskUI';
import * as ThemeProfileCommands from '@app/features/theme/commands/ThemeProfileCommands';
import ThemeEditTarget from '@app/features/theme/state/ThemeEditTarget';
import * as NotificationCommands from '@app/features/ui/commands/NotificationCommands';
import * as SoundCommands from '@app/features/ui/commands/SoundCommands';
import {Avatar} from '@app/features/ui/components/Avatar';
import {KeybindHint} from '@app/features/ui/keybind_hint/KeybindHint';
import NotificationState from '@app/features/ui/state/Notification';
import Sound from '@app/features/ui/state/Sound';
import * as UserCommands from '@app/features/user/commands/UserCommands';
import * as UserGuildSettingsCommands from '@app/features/user/commands/UserGuildSettingsCommands';
import * as UserSettingsCommands from '@app/features/user/commands/UserSettingsCommands';
import {connectSso} from '@app/features/user/commands/SsoLinkCommands';
import {canConnectSso} from '@app/features/user/components/modals/tabs/account_security_tab/SsoConnectRow';
import {isSsoLinked} from '@app/features/user/components/modals/tabs/account_security_tab/SsoDisconnectRow';
import {useChangeAvatarAction} from '@app/features/user/components/modals/tabs/my_profile_tab/AvatarUploader';
import Users from '@app/features/user/state/Users';
import UserSettings from '@app/features/user/state/UserSettings';
import * as DateUtils from '@app/features/user/utils/DateFormatting';
import * as LocaleUtils from '@app/features/user/utils/LocaleUtils';
import * as VoiceSettingsCommands from '@app/features/voice/commands/VoiceSettingsCommands';
import {useMediaDevices} from '@app/features/voice/hooks/useMediaDevices';
import VoiceSettings from '@app/features/voice/state/VoiceSettings';
import {StatusTypes} from '@fluxer/constants/src/StatusConstants';
import {
	FriendSourceFlags,
	RelationshipTypes,
	ThemeTypes,
	TimeFormatTypes,
	UserNotificationSettings,
} from '@fluxer/constants/src/UserConstants';
import {useLingui} from '@lingui/react/macro';
import {DeviceMobileIcon, MonitorIcon} from '@phosphor-icons/react';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect, useRef, useState} from 'react';

const failed = 'Не получилось сохранить. Проверьте связь и попробуйте ещё раз.';

export const ProfilePage: React.FC = observer(() => {
	const user = Users.currentUser;
	const [name, setName] = useState(user?.displayName ?? '');
	const [status, setStatus] = useState(UserSettings.customStatus?.text ?? '');
	const [bio, setBio] = useState(user?.bio ?? '');
	const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
	const saveAvatar = (avatar: string | null) => {
		UserCommands.update({avatar}).catch(() => setState('error'));
	};
	const changeAvatar = useChangeAvatarAction({onAvatarChange: saveAvatar});
	if (!user) return null;
	const save = async () => {
		setState('saving');
		try {
			await UserCommands.update({global_name: name.trim() || null, bio: bio.trim() || null});
			const text = status.trim();
			await UserSettingsCommands.update({
				customStatus: text ? {text, expiresAt: null, emojiId: null, emojiName: null} : null,
			});
			setState('saved');
		} catch {
			setState('error');
		}
	};
	const edit = (apply: (value: string) => void) => (value: string) => {
		apply(value);
		setState('idle');
	};
	return (
		<div className={styles.two}>
			<form
				onSubmit={(event) => {
					event.preventDefault();
					void save();
				}}
			>
				<TextField label="Имя" value={name} maxLength={32} onChange={edit(setName)} />
				<TextField label="Статус" value={status} maxLength={128} placeholder="Чем сейчас заняты?" onChange={edit(setStatus)} />
				<TextField label="О себе" value={bio} maxLength={160} onChange={edit(setBio)} />
				<Field label="Фото">
					{(id) => (
						<div className={styles.buttons} id={id}>
							<Btn onClick={() => changeAvatar.openChangeAvatar()}>Загрузить</Btn>
							{user.avatar && <Btn onClick={() => saveAvatar(null)}>Убрать</Btn>}
						</div>
					)}
				</Field>
				<div className={styles.buttons}>
					<Btn kind="primary" type="submit" disabled={state === 'saving'}>
						{state === 'saving' ? 'Сохраняю…' : 'Сохранить'}
					</Btn>
					<span role="status" className={state === 'error' ? styles.bad : styles.good}>
						{state === 'saved' ? 'Сохранено' : state === 'error' ? failed : ''}
					</span>
				</div>
			</form>
			<div className={styles.preview}>
				<div className={styles.cover} />
				<div className={styles.previewAvatar}>
					<Avatar user={user} size={80} status={StatusTypes.ONLINE} />
				</div>
				<h3>{name.trim() || user.username}</h3>
				<p>{status.trim() || bio.trim() || 'в сети'}</p>
			</div>
		</div>
	);
});

const deviceName = (browser: string | null, os: string | null): string =>
	[browser, os].filter(Boolean).join(', ') || 'Неизвестное устройство';

export const SecurityPage: React.FC = observer(() => {
	const user = Users.currentUser;
	const [error, setError] = useState<string | null>(null);
	useEffect(() => {
		void AuthSessionCommands.fetch(currentInstanceTarget());
	}, []);
	if (!user) return null;
	const sessions = AuthSessionState.authSessions;
	const current = (id: string, isCurrent: boolean) => isCurrent || id === AuthSessionState.authSessionIdHash;
	const others = sessions.filter((session) => !current(session.id, session.isCurrent));
	const signOut = (ids: Array<string>) => {
		setError(null);
		AuthSessionCommands.logout(ids, currentInstanceTarget()).catch(() => setError('Не получилось выйти на устройстве. Попробуйте ещё раз.'));
	};
	const linked = isSsoLinked(user) && !canConnectSso(user);
	return (
		<>
			<Card
				icon={<Logo size="card" />}
				title="Аккаунт TeamDesk"
				hint={
					linked
						? 'Подключён. Пароль и двухфакторная защита настраиваются в TeamDesk'
						: 'Не подключён. Подключите, чтобы входить через TeamDesk'
				}
				actions={
					linked ? (
						<Btn onClick={() => window.open(`${TEAMDESK_ORIGIN}/profile`, '_blank', 'noopener')}>Открыть TeamDesk</Btn>
					) : (
						<Btn
							kind="primary"
							onClick={() => {
								setError(null);
								connectSso().catch(() => setError('Не получилось подключить TeamDesk. Попробуйте ещё раз.'));
							}}
						>
							Подключить
						</Btn>
					)
				}
			/>
			<Title>Где вы вошли</Title>
			{sessions.map((session) => {
				const here = current(session.id, session.isCurrent);
				return (
					<Card
						key={session.id}
						icon={<IconTile>{session.clientDevice === 'mobile' ? <DeviceMobileIcon /> : <MonitorIcon />}</IconTile>}
						title={deviceName(session.clientBrowser, session.clientOs)}
						hint={
							here
								? 'Это устройство · сейчас'
								: session.approxLastUsedAt
									? DateUtils.getFormattedDateTime(session.approxLastUsedAt)
									: 'Давно'
						}
						actions={here ? undefined : <Btn onClick={() => signOut([session.id])}>Выйти</Btn>}
					/>
				);
			})}
			{others.length > 0 && (
				<Btn onClick={() => signOut(others.map((session) => session.id))}>Выйти на всех других устройствах</Btn>
			)}
			{error && (
				<p className={styles.bad} role="alert">
					{error}
				</p>
			)}
		</>
	);
});

export const PrivacyPage: React.FC = observer(() => {
	const everyone = FriendSourceFlags.MUTUAL_FRIENDS | FriendSourceFlags.MUTUAL_GUILDS | FriendSourceFlags.NO_RELATION;
	const blocked = Relationships.getRelationships().filter((relation) => relation.type === RelationshipTypes.BLOCKED);
	const chooseWho = (value: 'all' | 'friends') =>
		void UserSettingsCommands.update({
			defaultGuildsRestricted: value === 'friends',
			restrictedGuilds: value === 'friends' ? Guilds.getGuildIds() : [],
			friendSourceFlags: everyone,
		});
	return (
		<>
			<Title>Кто может написать мне первым</Title>
			<Choice
				label="Кто может написать мне первым"
				value={UserSettings.defaultGuildsRestricted ? 'friends' : 'all'}
				onChange={chooseWho}
				options={[
					{value: 'all', label: 'Все из TeamDesk', hint: 'Коллеги и люди из общих каналов'},
					{value: 'friends', label: 'Только друзья', hint: 'Остальные присылают заявку'},
				]}
			/>
			<Switch
				label="Показывать, когда я в сети"
				checked={UserSettings.status !== StatusTypes.INVISIBLE}
				onChange={(visible) =>
					void UserSettingsCommands.update({
						status: visible ? StatusTypes.ONLINE : StatusTypes.INVISIBLE,
						statusResetsAt: null,
						statusResetsTo: null,
					})
				}
			/>
			<Title>Заблокированные</Title>
			{blocked.length === 0 && <Card title={<span className={styles.quiet}>Вы никого не заблокировали</span>} />}
			{blocked.map((relation) => {
				const person = Users.getUser(relation.id);
				return (
					<Card
						key={relation.id}
						icon={person ? <Avatar user={person} size={36} /> : undefined}
						title={person?.displayName ?? 'Пользователь'}
						actions={
							<Btn onClick={() => void RelationshipCommands.removeRelationship(relation.id)}>Разблокировать</Btn>
						}
					/>
				);
			})}
		</>
	);
});

const PREVIEW: Record<TeamDeskPalette, [string, string, string]> = {
	midnight: ['#0b0c10', '#22252e', '#2547f4'],
	royal: ['#0a1a44', '#183275', '#3d6bff'],
	ink: ['#0e1621', '#1e2c3b', '#1d4ed8'],
	warm: ['#141210', '#2c2824', '#2c5cff'],
	light: ['#f3f5fa', '#ffffff', '#1d4ed8'],
};

export const AppearancePage: React.FC = observer(() => {
	const [palette, setCurrent] = useState<TeamDeskPalette>(getActivePalette);
	const followSystem = TeamDeskPrefs.values.followSystem;
	const choose = (next: TeamDeskPalette) => {
		TeamDeskPrefs.set({followSystem: false});
		setCurrent(next);
		setPalette(next);
		const base = PALETTE_INFO[next].base === 'light' ? ThemeTypes.LIGHT : ThemeTypes.DARK;
		ThemeProfileCommands.setThemePreference(base, ThemeEditTarget.target);
	};
	const follow = (on: boolean) => {
		if (!on) {
			choose(getActivePalette());
			return;
		}
		TeamDeskPrefs.set({followSystem: true});
		setPalette('midnight');
		ThemeProfileCommands.setThemePreference(ThemeTypes.SYSTEM, ThemeEditTarget.target);
	};
	const percent = Math.round(Accessibility.zoomLevel * 100);
	return (
		<>
			<Title>Тема</Title>
			<div className={styles.palettes} role="radiogroup" aria-label="Тема">
				{TEAMDESK_PALETTES.map((item) => {
					const [bg, bubble, accent] = PREVIEW[item];
					const on = !followSystem && item === palette;
					return (
						<button key={item} type="button" role="radio" aria-checked={on} data-on={on} onClick={() => choose(item)}>
							<span style={{background: bg}}>
								<i style={{background: bubble}} />
								<i style={{background: accent, marginInlineStart: 'auto'}} />
								<i style={{background: bubble, width: '60%'}} />
							</span>
							{PALETTE_INFO[item].label}
						</button>
					);
				})}
			</div>
			<Switch label="Как в системе" hint="Днём «Светлый», ночью «Полночь»" checked={followSystem} onChange={follow} />
			<Title>Размер текста</Title>
			<div className={styles.range}>
				<small aria-hidden="true">А</small>
				<input
					type="range"
					min={85}
					max={130}
					step={5}
					value={percent}
					style={{'--fill': `${((percent - 85) / 45) * 100}%`} as React.CSSProperties}
					aria-label="Размер текста"
					aria-valuetext={`${percent}%`}
					onChange={(event) => AccessibilityCommands.update({zoomLevel: Number(event.target.value) / 100})}
				/>
				<b aria-hidden="true">А</b>
			</div>
			<Switch
				label="Меньше анимации"
				checked={Accessibility.useReducedMotion}
				onChange={(on) =>
					AccessibilityCommands.update({syncReducedMotionWithSystem: !on, reducedMotionOverride: on ? true : null})
				}
			/>
		</>
	);
});

export const NotificationsPage: React.FC = observer(() => {
	const {i18n} = useLingui();
	const choose = (notify: TeamDeskNotify) => {
		TeamDeskPrefs.set({notify});
		if (notify === 'none') return;
		const level = notify === 'all' ? UserNotificationSettings.ALL_MESSAGES : UserNotificationSettings.ONLY_MENTIONS;
		for (const guildId of Guilds.getGuildIds()) UserGuildSettingsCommands.updateMessageNotifications(guildId, level);
	};
	const toggleDesktop = (on: boolean) => {
		if (!on) {
			NotificationCommands.permissionDenied(i18n, true);
			return;
		}
		void NotificationUtils.requestPermission(i18n);
	};
	const denied = typeof Notification !== 'undefined' && Notification.permission === 'denied';
	const desktop = NotificationState.browserNotificationsEnabled && !denied;
	return (
		<>
			<Title>О чём уведомлять</Title>
			<Choice
				label="О чём уведомлять"
				value={TeamDeskPrefs.values.notify}
				onChange={choose}
				options={[
					{value: 'important', label: 'Личные сообщения и упоминания', hint: 'Подходит большинству'},
					{value: 'all', label: 'Все сообщения', hint: 'Каналы, группы и треды'},
					{value: 'none', label: 'Ничего', hint: 'Только счётчики в списке'},
				]}
			/>
			<Switch
				label="Звук"
				checked={!Sound.settings.allSoundsDisabled}
				onChange={(on) => SoundCommands.updateSoundSettings({allSoundsDisabled: !on})}
			/>
			<Switch
				label="Уведомления на рабочем столе"
				hint={denied ? 'Запрещены в браузере. Разрешите их в настройках сайта' : desktop ? 'Разрешены в браузере' : undefined}
				checked={desktop}
				disabled={denied}
				onChange={toggleDesktop}
			/>
		</>
	);
});

export const ChatsPage: React.FC = observer(() => {
	const prefs = TeamDeskPrefs.values;
	return (
		<>
			<Switch
				label="Показывать последнее сообщение в списке чатов"
				checked={Accessibility.dmMessagePreviewMode !== DMMessagePreviewMode.NONE}
				onChange={(on) =>
					AccessibilityCommands.update({dmMessagePreviewMode: on ? DMMessagePreviewMode.ALL : DMMessagePreviewMode.NONE})
				}
			/>
			<Switch
				label="Отправлять клавишей Enter"
				hint={prefs.sendOnEnter ? 'Новая строка: Shift + Enter' : 'Отправить: Ctrl + Enter'}
				checked={prefs.sendOnEnter}
				onChange={(sendOnEnter) => TeamDeskPrefs.set({sendOnEnter})}
			/>
			<Switch
				label="Показывать, что я печатаю"
				checked={prefs.shareTyping}
				onChange={(shareTyping) => TeamDeskPrefs.set({shareTyping})}
			/>
			<Switch
				label="Карточки задач в сообщениях"
				hint="Номер задачи превращается в карточку TeamDesk"
				checked={prefs.taskCards}
				onChange={(taskCards) => TeamDeskPrefs.set({taskCards})}
			/>
			<Switch
				label="Предпросмотр ссылок"
				checked={UserSettings.renderEmbeds}
				onChange={(renderEmbeds) => void UserSettingsCommands.update({renderEmbeds})}
			/>
		</>
	);
});

const METER = 14;

/** Live microphone level. Runs only while the page is open and access was already granted or just requested. */
function useMicLevel(deviceId: string, active: boolean): number {
	const [level, setLevel] = useState(0);
	useEffect(() => {
		if (!active || !navigator.mediaDevices) return;
		let alive = true;
		let stream: MediaStream | null = null;
		let context: AudioContext | null = null;
		let timer: ReturnType<typeof setInterval> | undefined;
		navigator.mediaDevices
			.getUserMedia({audio: deviceId === 'default' ? true : {deviceId}})
			.then((media) => {
				stream = media;
				if (!alive) {
					for (const track of media.getTracks()) track.stop();
					return;
				}
				context = new AudioContext();
				const analyser = context.createAnalyser();
				analyser.fftSize = 512;
				context.createMediaStreamSource(media).connect(analyser);
				const data = new Uint8Array(analyser.fftSize);
				timer = setInterval(() => {
					analyser.getByteTimeDomainData(data);
					let peak = 0;
					for (const value of data) peak = Math.max(peak, Math.abs(value - 128));
					setLevel(Math.min(METER, Math.round((peak / 64) * METER)));
				}, 80);
			})
			.catch(() => setLevel(0));
		return () => {
			alive = false;
			if (timer) clearInterval(timer);
			for (const track of stream?.getTracks() ?? []) track.stop();
			void context?.close();
			setLevel(0);
		};
	}, [deviceId, active]);
	return level;
}

export const VoicePage: React.FC = observer(() => {
	const user = Users.currentUser;
	const {inputDevices, outputDevices, videoDevices, refreshDevices} = useMediaDevices();
	const allowed = inputDevices.some((device) => device.label);
	const [camera, setCamera] = useState<'off' | 'on' | 'error'>('off');
	const video = useRef<HTMLVideoElement>(null);
	const level = useMicLevel(VoiceSettings.inputDeviceId, allowed);
	const videoDeviceId = VoiceSettings.videoDeviceId;
	useEffect(() => {
		if (camera !== 'on') return;
		let alive = true;
		let stream: MediaStream | null = null;
		navigator.mediaDevices
			.getUserMedia({video: videoDeviceId === 'default' ? true : {deviceId: videoDeviceId}})
			.then((media) => {
				stream = media;
				if (!alive || !video.current) {
					for (const track of media.getTracks()) track.stop();
					return;
				}
				video.current.srcObject = media;
			})
			.catch(() => alive && setCamera('error'));
		return () => {
			alive = false;
			for (const track of stream?.getTracks() ?? []) track.stop();
		};
	}, [camera, videoDeviceId]);
	const options = (devices: ReadonlyArray<MediaDeviceInfo>) => {
		const named = devices
			.filter((device) => device.deviceId && device.deviceId !== 'default')
			.map((device, index) => ({value: device.deviceId, label: device.label || `Устройство ${index + 1}`}));
		return [{value: 'default', label: 'Как в системе'}, ...named];
	};
	return (
		<div className={styles.two}>
			<div>
				<SelectField
					label="Микрофон"
					value={VoiceSettings.inputDeviceId}
					options={options(inputDevices)}
					onChange={(inputDeviceId) => VoiceSettingsCommands.update({inputDeviceId})}
				/>
				{allowed ? (
					<div className={styles.meter} role="meter" aria-label="Громкость микрофона" aria-valuemin={0} aria-valuemax={METER} aria-valuenow={level}>
						{Array.from({length: METER}, (_, index) => (
							<i key={index} data-on={index < level} />
						))}
					</div>
				) : (
					<div className={styles.gap}>
						<Btn onClick={() => void refreshDevices({requestPermissions: true})}>Проверить микрофон</Btn>
					</div>
				)}
				<SelectField
					label="Динамики"
					value={VoiceSettings.outputDeviceId}
					options={options(outputDevices)}
					onChange={(outputDeviceId) => VoiceSettingsCommands.update({outputDeviceId})}
				/>
				<SelectField
					label="Камера"
					value={videoDeviceId}
					options={options(videoDevices)}
					onChange={(value) => VoiceSettingsCommands.update({videoDeviceId: value})}
				/>
				<Switch
					label="Убирать шум"
					hint="Клавиатура, вентилятор, улица"
					checked={VoiceSettings.voiceProcessingMode !== 'studio'}
					onChange={(on) => VoiceSettingsCommands.setActiveInputVoiceProcessingMode(on ? 'voice' : 'studio')}
				/>
			</div>
			<button type="button" className={styles.camera} onClick={() => setCamera(camera === 'on' ? 'off' : 'on')}>
				{camera === 'on' ? <video ref={video} autoPlay muted playsInline /> : user && <Avatar user={user} size={84} />}
				<span>
					{camera === 'on' ? 'Так вас увидят' : camera === 'error' ? 'Камера недоступна. Нажмите, чтобы повторить' : 'Нажмите, чтобы проверить камеру'}
				</span>
			</button>
		</div>
	);
});

const KEYS: ReadonlyArray<{label: string; action?: React.ComponentProps<typeof KeybindHint>['action']; keys?: string}> = [
	{label: 'Поиск по всему', action: 'nav_quick_switcher'},
	{label: 'Поиск в чате', action: 'misc_search'},
	{label: 'Новая строка', keys: 'Shift Enter'},
	{label: 'Прикрепить файл', action: 'chat_upload'},
	{label: 'Эмодзи', action: 'chat_toggle_emoji'},
	{label: 'Жирный', keys: 'Ctrl B'},
	{label: 'Курсив', keys: 'Ctrl I'},
	{label: 'Выключить микрофон', action: 'voice_toggle_mute'},
	{label: 'Выключить звук', action: 'voice_toggle_deafen'},
	{label: 'Изменить последнее', keys: '↑'},
	{label: 'Закрыть окно', keys: 'Esc'},
];

export const KeysPage: React.FC = observer(() => (
	<dl className={styles.keys}>
		{KEYS.map(({label, action, keys}) => (
			<div key={label}>
				<dt>{label}</dt>
				<dd>{action ? <KeybindHint action={action} /> : keys?.split(' ').map((key) => <kbd key={key}>{key}</kbd>)}</dd>
			</div>
		))}
	</dl>
));

export const LanguagePage: React.FC = observer(() => (
	<>
		<SelectField
			label="Язык"
			value={LocaleUtils.getCurrentLocale()}
			options={LocaleUtils.getSortedLocales().map((locale) => ({value: locale.code, label: locale.nativeName}))}
			onChange={(locale) => LocaleUtils.setLocale(locale)}
		/>
		<Title>Формат времени</Title>
		<Choice
			label="Формат времени"
			value={DateUtils.shouldUse12HourFormat(LocaleUtils.getFormattingLocale()) ? '12' : '24'}
			onChange={(value) =>
				void UserSettingsCommands.update({
					timeFormat: value === '12' ? TimeFormatTypes.TWELVE_HOUR : TimeFormatTypes.TWENTY_FOUR_HOUR,
				})
			}
			options={[
				{value: '24', label: '14:30'},
				{value: '12', label: '2:30 PM'},
			]}
		/>
		<Switch label="Проверять орфографию" checked={Spellcheck.enabled} onChange={(on) => Spellcheck.setEnabled(on)} />
	</>
));
