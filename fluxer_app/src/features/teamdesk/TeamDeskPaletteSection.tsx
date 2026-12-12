// SPDX-License-Identifier: AGPL-3.0-or-later

import * as ThemeProfileCommands from '@app/features/theme/commands/ThemeProfileCommands';
import ThemeEditTarget from '@app/features/theme/state/ThemeEditTarget';
import {
	getActivePalette,
	PALETTE_INFO,
	setPalette,
	TEAMDESK_PALETTES,
	type TeamDeskPalette,
} from '@app/features/teamdesk/TeamDeskPalette';
import styles from '@app/features/teamdesk/TeamDeskPaletteSection.module.css';
import {ThemeTypes} from '@fluxer/constants/src/UserConstants';
import type React from 'react';
import {useState} from 'react';

/** TeamDesk colour schemes: picks the palette and the matching dark/light base theme. */
export const TeamDeskPaletteSection: React.FC = () => {
	const [current, setCurrent] = useState<TeamDeskPalette>(getActivePalette);
	const choose = (palette: TeamDeskPalette) => {
		setCurrent(palette);
		setPalette(palette);
		const base = PALETTE_INFO[palette].base === 'light' ? ThemeTypes.LIGHT : ThemeTypes.DARK;
		ThemeProfileCommands.setThemePreference(base, ThemeEditTarget.target);
	};
	return (
		<div className={styles.wrap} role="radiogroup" aria-label="Цветовая схема TeamDesk" data-flx="teamdesk.palette-section">
			<p className={styles.title}>Цветовая схема</p>
			<div className={styles.row}>
				{TEAMDESK_PALETTES.map((palette) => {
					const info = PALETTE_INFO[palette];
					const selected = palette === current;
					return (
						<button
							key={palette}
							type="button"
							role="radio"
							aria-checked={selected}
							className={selected ? `${styles.option} ${styles.selected}` : styles.option}
							onClick={() => choose(palette)}
							data-flx="teamdesk.palette-section.option"
						>
							<span className={styles.swatch} style={{background: info.swatch[0]}}>
								<span className={styles.dot} style={{background: info.swatch[1]}} />
							</span>
							<span className={styles.label}>{info.label}</span>
						</button>
					);
				})}
			</div>
		</div>
	);
};
