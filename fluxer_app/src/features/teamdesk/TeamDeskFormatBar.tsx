// SPDX-License-Identifier: AGPL-3.0-or-later

import type {ComposerHandle} from '@app/features/lexical/composer/ComposerHandle';
import styles from '@app/features/teamdesk/TeamDeskFormatBar.module.css';
import {AtIcon, CodeIcon, type Icon, TextBIcon, TextItalicIcon, TextStrikethroughIcon} from '@phosphor-icons/react';
import type React from 'react';

const FORMATS: ReadonlyArray<{label: string; icon: Icon; wrapper: string}> = [
	{label: 'Жирный', icon: TextBIcon, wrapper: '**'},
	{label: 'Курсив', icon: TextItalicIcon, wrapper: '*'},
	{label: 'Зачёркнутый', icon: TextStrikethroughIcon, wrapper: '~~'},
	{label: 'Код', icon: CodeIcon, wrapper: '`'},
];

/** Formatting row above the message field, always visible on desktop. */
export const TeamDeskFormatBar: React.FC<{
	handleRef: React.RefObject<ComposerHandle | null>;
	disabled: boolean;
}> = ({handleRef, disabled}) => {
	const run = (action: (handle: ComposerHandle) => void) => () => {
		const handle = handleRef.current;
		if (!handle) return;
		action(handle);
		handle.focus();
	};
	// keeps the text selection: pressing a button must not blur the editor first
	const keepFocus = (event: React.MouseEvent) => event.preventDefault();
	return (
		<div className={styles.bar} role="toolbar" aria-label="Форматирование" data-flx="teamdesk.format-bar">
			{FORMATS.map(({label, icon: FormatIcon, wrapper}) => (
				<button
					key={label}
					type="button"
					title={label}
					aria-label={label}
					disabled={disabled}
					onMouseDown={keepFocus}
					onClick={run((handle) => handle.wrapSelection(wrapper, wrapper))}
				>
					<FormatIcon weight="bold" />
				</button>
			))}
			<button
				type="button"
				title="Упомянуть человека"
				aria-label="Упомянуть человека"
				disabled={disabled}
				onMouseDown={keepFocus}
				onClick={run((handle) => handle.insertTextAtCursor('@'))}
			>
				<AtIcon weight="bold" />
			</button>
		</div>
	);
};
