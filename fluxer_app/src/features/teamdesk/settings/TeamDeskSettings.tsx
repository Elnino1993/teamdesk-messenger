// SPDX-License-Identifier: AGPL-3.0-or-later
// Settings window of the approved design: nine sections on the left, one page on the right.

import {LogoutModal} from '@app/features/app/components/dialogs/components/LogoutModal';
import {
	AppearancePage,
	ChatsPage,
	KeysPage,
	LanguagePage,
	NotificationsPage,
	PrivacyPage,
	ProfilePage,
	SecurityPage,
	VoicePage,
} from '@app/features/teamdesk/settings/TeamDeskSettingsPages';
import styles from '@app/features/teamdesk/settings/TeamDeskSettings.module.css';
import {Section} from '@app/features/teamdesk/ui/TeamDeskUI';
import * as ModalCommands from '@app/features/ui/commands/ModalCommands';
import {modal} from '@app/features/ui/commands/ModalCommands';
import {
	BellIcon,
	CaretLeftIcon,
	CaretRightIcon,
	ChatCircleTextIcon,
	GlobeIcon,
	type Icon,
	KeyboardIcon,
	LockIcon,
	MagnifyingGlassIcon,
	MicrophoneIcon,
	PaletteIcon,
	SignOutIcon,
	UserIcon,
	UsersIcon,
} from '@phosphor-icons/react';
import type React from 'react';
import {useEffect, useState} from 'react';

type PageId = 'profile' | 'security' | 'privacy' | 'appearance' | 'notifications' | 'chats' | 'voice' | 'keys' | 'language';

interface PageInfo {
	readonly id: PageId;
	readonly label: string;
	readonly icon: Icon;
	readonly page: React.FC;
	readonly words: string;
}

const GROUPS: ReadonlyArray<{label: string; pages: ReadonlyArray<PageInfo>}> = [
	{
		label: 'Аккаунт',
		pages: [
			{id: 'profile', label: 'Профиль', icon: UserIcon, page: ProfilePage, words: 'имя статус фото о себе аватар'},
			{id: 'security', label: 'Вход и безопасность', icon: LockIcon, page: SecurityPage, words: 'teamdesk устройства выйти пароль подключить'},
			{id: 'privacy', label: 'Кто может писать', icon: UsersIcon, page: PrivacyPage, words: 'друзья заблокированные в сети приватность'},
		],
	},
	{
		label: 'Мессенджер',
		pages: [
			{id: 'appearance', label: 'Оформление', icon: PaletteIcon, page: AppearancePage, words: 'тема цвет размер текста анимация светлая тёмная'},
			{id: 'notifications', label: 'Уведомления', icon: BellIcon, page: NotificationsPage, words: 'звук рабочий стол упоминания'},
			{id: 'chats', label: 'Чаты', icon: ChatCircleTextIcon, page: ChatsPage, words: 'enter печатаю карточки задач ссылки последнее сообщение'},
			{id: 'voice', label: 'Звук и видео', icon: MicrophoneIcon, page: VoicePage, words: 'микрофон камера динамики шум'},
			{id: 'keys', label: 'Горячие клавиши', icon: KeyboardIcon, page: KeysPage, words: 'сочетания ctrl'},
			{id: 'language', label: 'Язык и время', icon: GlobeIcon, page: LanguagePage, words: 'русский формат орфография'},
		],
	},
];
const PAGES = GROUPS.flatMap((group) => group.pages);

/** Old tab names still used across the app, mapped to the nine pages. */
const LEGACY: Record<string, PageId> = {
	my_profile: 'profile',
	account_security: 'security',
	devices: 'security',
	linked_accounts: 'security',
	privacy_safety: 'privacy',
	blocked_users: 'privacy',
	appearance: 'appearance',
	themes: 'appearance',
	accessibility: 'appearance',
	notifications: 'notifications',
	chat_settings: 'chats',
	advanced: 'chats',
	voice_video: 'voice',
	keybinds: 'keys',
	language: 'language',
};

export const TeamDeskSettings: React.FC<{
	initialTab?: string;
	mobile: boolean;
	onClose: () => void;
	/** Phone profile tab: shown instead of the back button and search. */
	intro?: React.ReactNode;
}> = ({
	initialTab,
	mobile,
	onClose,
	intro,
}) => {
	const [current, setCurrent] = useState<PageId | null>(
		(initialTab ? LEGACY[initialTab] : undefined) ?? (mobile ? null : 'profile'),
	);
	const [query, setQuery] = useState('');
	useEffect(() => {
		if (!mobile && current === null) setCurrent('profile');
	}, [mobile, current]);
	const words = query.trim().toLowerCase();
	const matches = (page: PageInfo) => !words || `${page.label} ${page.words}`.toLowerCase().includes(words);
	const active = PAGES.find((page) => page.id === current);
	const Page = active?.page;
	const showList = !mobile || !active;
	return (
		<div className={styles.root} data-mobile={mobile} data-flx="teamdesk.settings">
			{showList && (
				<nav className={styles.nav} aria-label="Настройки">
					<header>
						{!intro && (
							<button type="button" className={styles.back} aria-label="Закрыть настройки" onClick={onClose}>
								<CaretLeftIcon />
							</button>
						)}
						<h2>{intro ? 'Профиль' : 'Настройки'}</h2>
					</header>
					{!intro && <label className={styles.search}>
						<MagnifyingGlassIcon aria-hidden="true" />
						<input
							value={query}
							placeholder="Найти настройку"
							aria-label="Найти настройку"
							onChange={(event) => setQuery(event.target.value)}
						/>
					</label>}
					<div className={styles.list}>
						{intro}
						{GROUPS.map((group) => {
							const pages = group.pages.filter(matches).filter((page) => !mobile || page.id !== 'keys');
							if (pages.length === 0) return null;
							return (
								<div key={group.label}>
									<Section>{group.label}</Section>
									{pages.map(({id, label, icon: PageIcon}) => (
										<button
											key={id}
											type="button"
											className={styles.item}
											aria-current={id === current ? 'page' : undefined}
											onClick={() => setCurrent(id)}
										>
											<PageIcon aria-hidden="true" />
											{label}
											{mobile && <CaretRightIcon className={styles.arrow} aria-hidden="true" />}
										</button>
									))}
								</div>
							);
						})}
						{words && !PAGES.some(matches) && <p className={styles.nothing}>Ничего не нашлось</p>}
						<button
							type="button"
							className={`${styles.item} ${styles.logout}`}
							onClick={() => ModalCommands.push(modal(() => <LogoutModal />))}
						>
							<SignOutIcon aria-hidden="true" />
							Выйти
						</button>
					</div>
					<footer>
						TeamDesk Messenger 2026.12
						{/* AGPL-3.0 section 13: source of this modified version */}
						<a href="https://github.com/Elnino1993/teamdesk-messenger" target="_blank" rel="noopener noreferrer">
							Исходный код (AGPL-3.0)
						</a>
					</footer>
				</nav>
			)}
			{active && Page && (
				<section className={styles.page} aria-label={active.label}>
					<header>
						{mobile && (
							<button type="button" className={styles.back} aria-label="Назад" onClick={() => setCurrent(null)}>
								<CaretLeftIcon />
							</button>
						)}
						<h2>{active.label}</h2>
					</header>
					<div className={styles.body}>
						<div className={styles.inner}>
							<Page key={active.id} />
						</div>
					</div>
				</section>
			)}
		</div>
	);
};
