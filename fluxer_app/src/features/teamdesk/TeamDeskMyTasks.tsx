// SPDX-License-Identifier: AGPL-3.0-or-later

import styles from '@app/features/teamdesk/TeamDeskMyTasks.module.css';
import {STATUS_LABEL} from '@app/features/teamdesk/TeamDeskTaskChips';
import {TEAMDESK_ORIGIN, type TeamDeskTask} from '@app/features/teamdesk/TeamDeskTasks';
import type React from 'react';
import {useEffect, useState} from 'react';

type State = {kind: 'loading'} | {kind: 'signed-out'} | {kind: 'error'} | {kind: 'ready'; tasks: Array<TeamDeskTask>};

async function load(): Promise<State> {
	try {
		const res = await fetch(`${TEAMDESK_ORIGIN}/api/messenger/tasks?mine=1`, {credentials: 'include'});
		if (res.status === 401) return {kind: 'signed-out'};
		if (!res.ok) return {kind: 'error'};
		return {kind: 'ready', tasks: ((await res.json()) as {tasks?: Array<TeamDeskTask>}).tasks ?? []};
	} catch {
		return {kind: 'error'};
	}
}

/** My open TeamDesk tasks, shown by the "Задачи" filter of the left column. */
export const TeamDeskMyTasks: React.FC = () => {
	const [state, setState] = useState<State>({kind: 'loading'});
	const [attempt, setAttempt] = useState(0);
	useEffect(() => {
		let alive = true;
		void load().then((next) => {
			if (alive) setState(next);
		});
		return () => {
			alive = false;
		};
	}, [attempt]);
	if (state.kind === 'loading') return <p className={styles.note}>Загружаю задачи…</p>;
	if (state.kind === 'signed-out') {
		return (
			<p className={styles.note}>
				Войдите в <a href={TEAMDESK_ORIGIN}>TeamDesk</a>, чтобы видеть свои задачи
			</p>
		);
	}
	if (state.kind === 'error') {
		return (
			<p className={styles.note}>
				Не удалось загрузить задачи
				<button type="button" className={styles.retry} onClick={() => setAttempt(attempt + 1)}>
					Повторить
				</button>
			</p>
		);
	}
	if (state.tasks.length === 0) return <p className={styles.note}>Открытых задач на вас нет</p>;
	return (
		<ul className={styles.list} data-flx="teamdesk.my-tasks">
			{state.tasks.map((task) => (
				<li key={task.key}>
					<a className={styles.task} href={task.url} target="_blank" rel="noopener noreferrer">
						<span className={styles.title}>{task.title}</span>
						<span className={styles.meta}>
							<code className={styles.key}>{task.key}</code>
							{STATUS_LABEL[task.status] ?? task.status}
						</span>
					</a>
				</li>
			))}
		</ul>
	);
};
