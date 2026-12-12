// SPDX-License-Identifier: AGPL-3.0-or-later

import {findTaskKeys, getCachedTask, loadTasks, type TeamDeskTask} from '@app/features/teamdesk/TeamDeskTasks';
import styles from '@app/features/teamdesk/TeamDeskTaskChips.module.css';
import type React from 'react';
import {useEffect, useMemo, useState} from 'react';

export const STATUS_LABEL: Record<string, string> = {
	NEEDS_REVIEW: 'Ждёт разбора',
	NEW: 'Новая',
	IN_PROGRESS: 'В работе',
	REVIEW: 'На проверке',
	QA: 'Тестирование',
	DONE: 'Готово',
	BLOCKED: 'Заблокирована',
};

function resolved(keys: ReadonlyArray<string>): Array<TeamDeskTask> {
	return keys.map(getCachedTask).filter((t): t is TeamDeskTask => t != null);
}

/** Cards for TeamDesk tasks mentioned in a message: key, title and status, linking to the task. */
export const TeamDeskTaskChips: React.FC<{content: string | null | undefined}> = ({content}) => {
	const keys = useMemo(() => findTaskKeys(content), [content]);
	const [tasks, setTasks] = useState<Array<TeamDeskTask>>(() => resolved(keys));
	useEffect(() => {
		if (keys.length === 0) return;
		let alive = true;
		void loadTasks(keys).then(() => {
			if (alive) setTasks(resolved(keys));
		});
		return () => {
			alive = false;
		};
	}, [keys]);
	if (tasks.length === 0) return null;
	return (
		<div className={styles.list} data-flx="teamdesk.task-chips">
			{tasks.map((task) => (
				<a
					key={task.key}
					href={task.url}
					target="_blank"
					rel="noopener noreferrer"
					className={styles.chip}
					data-flx="teamdesk.task-chips.chip"
				>
					<code className={styles.key}>{task.key}</code>
					<span className={styles.title}>{task.title}</span>
					<span className={styles.status} data-status={task.status}>
						{STATUS_LABEL[task.status] ?? task.status}
					</span>
				</a>
			))}
		</div>
	);
};
