// SPDX-License-Identifier: AGPL-3.0-or-later

import * as Modal from '@app/features/app/components/dialogs/Modal';
import {SettingsModalContainer} from '@app/features/app/components/dialogs/shared/SettingsModalLayout';
import settingsModalStyles from '@app/features/app/components/dialogs/shared/SettingsModalLayout.module.css';
import {ComponentBus} from '@app/features/platform/utils/ComponentBus';
import {TeamDeskSettings} from '@app/features/teamdesk/settings/TeamDeskSettings';
import * as ModalCommands from '@app/features/ui/commands/ModalCommands';
import MobileLayout from '@app/features/ui/state/MobileLayout';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect, useState} from 'react';

interface UserSettingsModalProps {
	initialTab?: string;
	initialGuildId?: string;
	initialSubtab?: string;
}

export const UserSettingsModal: React.FC<UserSettingsModalProps> = observer(({initialTab}) => {
	const [target, setTarget] = useState({tab: initialTab, key: 0});
	useEffect(
		() =>
			ComponentBus.subscribe('USER_SETTINGS_TAB_SELECT', (args?: unknown) => {
				const {tab} = (args ?? {}) as {tab?: string};
				if (typeof tab === 'string') setTarget((previous) => ({tab, key: previous.key + 1}));
			}),
		[],
	);
	const close = () => ModalCommands.pop();
	return (
		<Modal.Root
			size="fullscreen"
			className={settingsModalStyles.modalRoot}
			onClose={close}
			data-flx="user.user-settings-modal.modal-root"
		>
			<Modal.ScreenReaderLabel text="Настройки" data-flx="user.user-settings-modal.modal-screen-reader-label" />
			<SettingsModalContainer fullscreen={true} data-flx="user.user-settings-modal.settings-modal-container">
				<TeamDeskSettings key={target.key} initialTab={target.tab} mobile={MobileLayout.enabled} onClose={close} />
			</SettingsModalContainer>
		</Modal.Root>
	);
});
