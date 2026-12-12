// SPDX-License-Identifier: AGPL-3.0-or-later

import styles from '@app/features/app/components/layout/GuildLayout.module.css';
import {MobileChatPane} from '@app/features/app/components/layout/MobileChatPager';
import {useParams} from '@app/features/platform/components/router/RouterReact';
import {FavoritesPage} from '@app/features/teamdesk/pages/TeamDeskPages';
import {TeamDeskInbox} from '@app/features/teamdesk/TeamDeskInbox';
import MobileLayout from '@app/features/ui/state/MobileLayout';
import VoiceCallFullscreen from '@app/features/voice/state/VoiceCallFullscreen';
import {observer} from 'mobx-react-lite';
import type React from 'react';

/** TeamDesk: favorites are a page of tiles next to the usual left column, not a separate sidebar. */
export const FavoritesLayout = observer(({children}: {children: React.ReactNode}) => {
	const {channelId} = useParams() as {channelId?: string};
	const content = channelId ? children : <FavoritesPage />;
	if (MobileLayout.enabled) {
		if (VoiceCallFullscreen.isActive) return content;
		return channelId ? <MobileChatPane>{content}</MobileChatPane> : content;
	}
	return (
		<div className={styles.guildLayoutContainer} data-flx="app.favorites-layout.guild-layout-container">
			<div className={styles.guildLayoutContent} data-flx="app.favorites-layout.guild-layout-content">
				<TeamDeskInbox />
				<div className={styles.guildMainContent} data-flx="app.favorites-layout.guild-main-content">
					{content}
				</div>
			</div>
		</div>
	);
});
