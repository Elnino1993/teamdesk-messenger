// SPDX-License-Identifier: AGPL-3.0-or-later

import * as NavigationCommands from '@app/features/navigation/commands/NavigationCommands';
import styles from '@app/features/teamdesk/TeamDeskInbox.module.css';
import {ArrowLeftIcon} from '@app/features/ui/icons/DirectionalIcons';
import {ME} from '@fluxer/constants/src/AppConstants';
import type React from 'react';

/** Desktop has no community rail, so Favorites needs its own way back to the main column. */
export const TeamDeskBackToInbox: React.FC = () => (
	<button type="button" className={styles.back} onClick={() => NavigationCommands.selectChannel(ME, null)}>
		<ArrowLeftIcon weight="bold" />
		Все чаты
	</button>
);
