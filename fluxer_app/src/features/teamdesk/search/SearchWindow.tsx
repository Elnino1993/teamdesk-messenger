// SPDX-License-Identifier: AGPL-3.0-or-later

import styles from '@app/features/teamdesk/dialogs/TeamDeskDialogs.module.css';
import {SearchEverything} from '@app/features/teamdesk/search/TeamDeskSearch';
import * as Modal from '@app/features/app/components/dialogs/Modal';
import type React from 'react';

export const SearchWindow: React.FC = () => (
	<Modal.Root size="small" centered className={styles.root}>
		<Modal.ScreenReaderLabel text="Поиск по всему" />
		<SearchEverything />
	</Modal.Root>
);
