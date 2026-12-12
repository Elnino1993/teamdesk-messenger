// SPDX-License-Identifier: AGPL-3.0-or-later
// Sign-in screen of the approved design (01): one button, TeamDesk account only.

import RuntimeConfig from '@app/features/app/state/RuntimeConfig';
import {startSsoLogin} from '@app/features/auth/state/AuthFlow';
import styles from '@app/features/teamdesk/pages/TeamDeskPages.module.css';
import {Btn, Logo} from '@app/features/teamdesk/ui/TeamDeskUI';
import {navigateToExternalURL} from '@app/features/ui/utils/NativeUtils';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useState} from 'react';

/**
 * Whether the one-button screen is shown. Without TeamDesk sign-in there is nothing to press, and
 * /login?method=password keeps the old form reachable for an administrator who is not linked yet.
 */
export function showsTeamDeskLogin(search: string): boolean {
	const params = new URLSearchParams(search);
	return (
		RuntimeConfig.getSnapshotOrNull()?.sso?.enabled === true &&
		params.get('method') !== 'password' &&
		!params.has('handoff')
	);
}

export const TeamDeskLogin: React.FC<{redirectTo: string | null}> = observer(({redirectTo}) => {
	const [state, setState] = useState<'idle' | 'busy' | 'error'>('idle');
	const signIn = async () => {
		setState('busy');
		try {
			const {authorizationUrl} = await startSsoLogin({
				redirectTo: redirectTo ?? undefined,
				runtimeSnapshot: RuntimeConfig.getSnapshot(),
			});
			await navigateToExternalURL(authorizationUrl);
		} catch {
			setState('error');
		}
	};
	return (
		<main className={styles.login} data-flx="teamdesk.login">
			<div>
				<Logo size="big" />
				<h1>TeamDesk Messenger</h1>
				<p>Чаты, звонки и задачи команды в одном месте</p>
				<Btn kind="primary" wide disabled={state === 'busy'} onClick={() => void signIn()}>
					{state === 'busy' ? 'Открываю TeamDesk…' : 'Войти через TeamDesk'}
				</Btn>
				{state === 'error' && <p role="alert">Не получилось открыть TeamDesk. Проверьте связь и попробуйте ещё раз.</p>}
				<small>Нужен аккаунт TeamDesk. Если его нет, попросите администратора вас пригласить.</small>
			</div>
		</main>
	);
});
