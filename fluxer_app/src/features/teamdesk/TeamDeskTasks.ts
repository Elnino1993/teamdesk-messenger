// SPDX-License-Identifier: AGPL-3.0-or-later
// TeamDesk task cards: task keys in messages (WR-21, TD-5) resolved through TeamDesk.
// The request carries the TeamDesk session cookie (same site), and TeamDesk only returns
// tasks this person may see. Unknown or hidden keys simply render nothing.

export const TEAMDESK_ORIGIN = 'https://teamdesk.help';

export interface TeamDeskTask {
	key: string;
	title: string;
	status: string;
	priority: string;
	url: string;
}

const KEY_PATTERN = /\b([A-Z][A-Z0-9]{0,9})-(\d{1,7})\b/g;
const MAX_KEYS_PER_MESSAGE = 5;

export function findTaskKeys(content: string | null | undefined): Array<string> {
	if (!content) return [];
	const out = new Set<string>();
	for (const match of content.matchAll(KEY_PATTERN)) {
		out.add(`${match[1]}-${match[2]}`);
		if (out.size >= MAX_KEYS_PER_MESSAGE) break;
	}
	return [...out];
}

// key -> task, or null when TeamDesk did not return it (unknown, hidden, signed out)
const cache = new Map<string, TeamDeskTask | null>();
const waiters = new Map<string, Array<() => void>>();
let queued = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;

async function flush(): Promise<void> {
	timer = null;
	const keys = [...queued];
	queued = new Set();
	if (keys.length === 0) return;
	for (let i = 0; i < keys.length; i += 20) {
		const chunk = keys.slice(i, i + 20);
		let tasks: Array<TeamDeskTask> = [];
		try {
			const res = await fetch(`${TEAMDESK_ORIGIN}/api/messenger/tasks?keys=${encodeURIComponent(chunk.join(','))}`, {
				credentials: 'include',
			});
			if (res.ok) tasks = ((await res.json()) as {tasks?: Array<TeamDeskTask>}).tasks ?? [];
		} catch {
			tasks = [];
		}
		const byKey = new Map(tasks.map((t) => [t.key.toUpperCase(), t]));
		for (const key of chunk) {
			cache.set(key, byKey.get(key.toUpperCase()) ?? null);
			for (const done of waiters.get(key) ?? []) done();
			waiters.delete(key);
		}
	}
}

export function getCachedTask(key: string): TeamDeskTask | null | undefined {
	return cache.get(key);
}

/** Resolves once every key has an answer (task or null). Requests are batched. */
export function loadTasks(keys: ReadonlyArray<string>): Promise<void> {
	const missing = keys.filter((k) => !cache.has(k));
	if (missing.length === 0) return Promise.resolve();
	const all = missing.map(
		(key) =>
			new Promise<void>((resolve) => {
				const list = waiters.get(key) ?? [];
				list.push(resolve);
				waiters.set(key, list);
				queued.add(key);
			}),
	);
	if (!timer) timer = setTimeout(() => void flush(), 60);
	return Promise.all(all).then(() => undefined);
}

/** Creates a task from a message. Returns the task, or why it did not work. */
export async function createTaskFromMessage(
	title: string,
	description: string,
): Promise<TeamDeskTask | 'signed-out' | 'error'> {
	try {
		const res = await fetch(`${TEAMDESK_ORIGIN}/api/messenger/tasks`, {
			method: 'POST',
			credentials: 'include',
			headers: {'content-type': 'application/json'},
			body: JSON.stringify({title, description: description.slice(0, 10_000)}),
		});
		if (res.status === 401) return 'signed-out';
		if (!res.ok) return 'error';
		return ((await res.json()) as {task: TeamDeskTask}).task;
	} catch {
		return 'error';
	}
}

/** My open tasks, or why they could not be loaded. */
export async function fetchMyTasks(): Promise<Array<TeamDeskTask> | 'signed-out' | 'error'> {
	try {
		const res = await fetch(`${TEAMDESK_ORIGIN}/api/messenger/tasks?mine=1`, {credentials: 'include'});
		if (res.status === 401) return 'signed-out';
		if (!res.ok) return 'error';
		return ((await res.json()) as {tasks?: Array<TeamDeskTask>}).tasks ?? [];
	} catch {
		return 'error';
	}
}
