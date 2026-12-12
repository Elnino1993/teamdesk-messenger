// SPDX-License-Identifier: AGPL-3.0-or-later
// TeamDesk: while the app loads, the outline of its own screen: one left column and the chat.

import {Routes} from '@app/app/Routes';
import {ConnectionNagbar} from '@app/features/app/components/layout/app_layout/nagbars/ConnectionNagbar';
import styles from '@app/features/app/components/skeleton/AppSkeleton.module.css';
import KeybindManager from '@app/features/app/keybindings/KeybindManager';
import {useLocation} from '@app/features/platform/components/router/RouterReact';
import td from '@app/features/teamdesk/TeamDeskSkeleton.module.css';
import {Logo} from '@app/features/teamdesk/ui/TeamDeskUI';
import MobileLayout from '@app/features/ui/state/MobileLayout';
import {flxElementClassName} from '@app/lib/react';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useLayoutEffect} from 'react';

const ROWS = [72, 54, 88, 60, 40, 66, 80, 48];
const BUBBLES = [46, 34, 52, 28, 40];

interface AppSkeletonProps {
	readonly isExiting?: boolean;
	readonly onTransitionEnd?: React.TransitionEventHandler<HTMLElement>;
	readonly effectivePathname?: string;
}

export const AppSkeleton = observer(({isExiting = false, onTransitionEnd, effectivePathname}: AppSkeletonProps) => {
	const location = useLocation();
	const pathname = effectivePathname ?? location.pathname;
	const isMobile = MobileLayout.enabled;
	const isChat = /^\/channels\/[^/]+\/\d+/.test(pathname);
	useLayoutEffect(() => {
		if (isExiting) return;
		KeybindManager.suspend();
		return () => KeybindManager.resume();
	}, [isExiting]);
	const showInbox = !isMobile || (Routes.isChannelRoute(pathname) && !isChat);
	const showChat = !isMobile || !showInbox;
	return (
		<flx-app-skeleton
			className={flxElementClassName(styles.container, td.root, isExiting && styles.containerExiting)}
			aria-busy={isExiting ? undefined : 'true'}
			aria-hidden={isExiting || undefined}
			onTransitionEnd={onTransitionEnd}
			data-flx="app.skeleton.app-skeleton.container--2"
		>
			<ConnectionNagbar isMobile={isMobile} rememberedRows={[]} />
			<div className={td.screen}>
				{showInbox && (
					<div className={td.inbox}>
						<div className={td.head}>
							<Logo />
							<i style={{width: 110}} />
						</div>
						<i className={td.search} />
						<div className={td.chips}>
							<i />
							<i />
							<i />
						</div>
						{ROWS.map((width, index) => (
							<div key={index} className={td.row}>
								<i />
								<span>
									<i style={{width: `${width}%`}} />
									<i style={{width: `${Math.min(92, width + 14)}%`}} />
								</span>
							</div>
						))}
					</div>
				)}
				{showChat && (
					<div className={td.chat}>
						<div className={td.head}>
							<i className={td.tile} />
							<i style={{width: 140}} />
						</div>
						<div className={td.messages}>
							{BUBBLES.map((width, index) => (
								<i key={index} style={{width: `${width}%`}} data-own={index === 3 || undefined} />
							))}
						</div>
						<i className={td.composer} />
					</div>
				)}
			</div>
		</flx-app-skeleton>
	);
});
