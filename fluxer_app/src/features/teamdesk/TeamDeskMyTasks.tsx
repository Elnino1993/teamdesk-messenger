// SPDX-License-Identifier: AGPL-3.0-or-later

import styles from '@app/features/teamdesk/TeamDeskMyTasks.module.css';
import {Section} from '@app/features/teamdesk/ui/TeamDeskUI';
import {STATUS_LABEL} from '@app/features/teamdesk/TeamDeskTaskChips';
import {fetchMyTasks, TEAMDESK_ORIGIN, type TeamDeskTask} from '@app/features/teamdesk/TeamDeskTasks';
import type React from 'react';
import {useEffect, useState} from 'react';

const ORDER: ReadonlyArray<[string, ReadonlyArray<string>]> = [
	['В работе', ['IN_PROGRESS']],
	['Заблокированы', ['BLOCKED']],
	['На проверке', ['REVIEW', 'QA']],
	['Новые', ['NEW', 'NEEDS_REVIEW']],
];

type State = {kind: 'loading'} | {kind: 'signed-out'} | {kind: 'error'} | {kind: 'ready'; tasks: Array<TeamDeskTask>};

async function load(): Promise<State> {
	const tasks = await fetchMyTasks();
	return typeof tasks === 'string' ? {kind: tasks} : {kind: 'ready', tasks};
}

/** My open TeamDesk tasks, shown by the "Задачи" filter of the left column. */
export const TeamDeskMyTasks: React.FC<{onLoaded?: (count: number) => void}> = ({onLoaded}) => {
	const [state, setState] = useState<State>({kind: 'loading'});
	const [attempt, setAttempt] = useState(0);
	useEffect(() => {
		let alive = true;
		void load().then((next) => {
			if (!alive) return;
			setState(next);
			if (next.kind === 'ready') onLoaded?.(next.tasks.length);
		});
		return () => {
			alive = false;
		};
	}, [attempt, onLoaded]);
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
		<div data-flx="teamdesk.my-tasks">
			{ORDER.map(([label, statuses]) => {
				const tasks = state.tasks.filter((task) => statuses.includes(task.status));
				if (tasks.length === 0) return null;
				return (
					<section key={label}>
						<Section>{label}</Section>
						<ul className={styles.list}>
							{tasks.map((task) => (
								<li key={task.key}>
									<a className={styles.task} href={task.url} target="_blank" rel="noopener noreferrer">
										<span className={styles.title}>{task.title}</span>
										<span className={styles.meta}>
											<code className={styles.key}>{task.key}</code>
											<em data-status={task.status}>{STATUS_LABEL[task.status] ?? task.status}</em>
										</span>
									</a>
								</li>
							))}
						</ul>
					</section>
				);
			})}
		</div>
	);
};
