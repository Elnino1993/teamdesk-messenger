// SPDX-License-Identifier: AGPL-3.0-or-later
// Small building blocks of the approved design (brand/screens): button, field, switch, choice list, card.

import styles from '@app/features/teamdesk/ui/TeamDeskUI.module.css';
import {CaretDownIcon} from '@phosphor-icons/react';
import type React from 'react';
import {useId} from 'react';

const cx = (...names: Array<string | false | undefined>): string => names.filter(Boolean).join(' ');

export const Btn: React.FC<
	React.ButtonHTMLAttributes<HTMLButtonElement> & {kind?: 'plain' | 'primary' | 'danger'; wide?: boolean}
> = ({kind = 'plain', wide, className, ...rest}) => (
	<button
		type="button"
		className={cx(
			styles.btn,
			kind === 'primary' && styles.primary,
			kind === 'danger' && styles.danger,
			wide && styles.wide,
			className,
		)}
		{...rest}
	/>
);

export const IconBtn: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & {label: string}> = ({label, ...rest}) => (
	<button type="button" className={styles.iconBtn} aria-label={label} title={label} {...rest} />
);

export const Title: React.FC<{children: React.ReactNode}> = ({children}) => <h3 className={styles.title}>{children}</h3>;

export const Section: React.FC<{children: React.ReactNode}> = ({children}) => (
	<div className={styles.section}>{children}</div>
);

export const Field: React.FC<{label: string; error?: string | null; children: (id: string) => React.ReactNode}> = ({
	label,
	error,
	children,
}) => {
	const id = useId();
	return (
		<div className={styles.field}>
			<label htmlFor={id}>{label}</label>
			{children(id)}
			{error && (
				<p className={styles.error} role="alert">
					{error}
				</p>
			)}
		</div>
	);
};

export const TextField: React.FC<
	Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
		label: string;
		error?: string | null;
		onChange: (value: string) => void;
	}
> = ({label, error, onChange, ...rest}) => (
	<Field label={label} error={error}>
		{(id) => <input id={id} className={styles.input} onChange={(event) => onChange(event.target.value)} {...rest} />}
	</Field>
);

export const SelectField: React.FC<{
	label: string;
	value: string;
	options: ReadonlyArray<{value: string; label: string}>;
	onChange: (value: string) => void;
	disabled?: boolean;
}> = ({label, value, options, onChange, disabled}) => (
	<Field label={label}>
		{(id) => (
			<div className={styles.select}>
				<select id={id} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
					{options.map((option) => (
						<option key={option.value} value={option.value}>
							{option.label}
						</option>
					))}
				</select>
				<CaretDownIcon weight="bold" aria-hidden="true" />
			</div>
		)}
	</Field>
);

export const Switch: React.FC<{
	label: string;
	hint?: string;
	checked: boolean;
	disabled?: boolean;
	onChange: (checked: boolean) => void;
}> = ({label, hint, checked, disabled, onChange}) => (
	<label className={styles.switchRow}>
		<span>
			<b>{label}</b>
			{hint && <small>{hint}</small>}
		</span>
		<input
			type="checkbox"
			role="switch"
			checked={checked}
			disabled={disabled}
			onChange={(event) => onChange(event.target.checked)}
		/>
		<i aria-hidden="true" />
	</label>
);

export function Choice<T extends string>({
	label,
	value,
	options,
	onChange,
}: {
	label: string;
	value: T;
	options: ReadonlyArray<{value: T; label: string; hint?: string}>;
	onChange: (value: T) => void;
}): React.ReactElement {
	const name = useId();
	return (
		<div className={styles.choice} role="radiogroup" aria-label={label}>
			{options.map((option) => (
				<label key={option.value}>
					<input type="radio" name={name} checked={option.value === value} onChange={() => onChange(option.value)} />
					<i aria-hidden="true" />
					<span>
						<b>{option.label}</b>
						{option.hint && <small>{option.hint}</small>}
					</span>
				</label>
			))}
		</div>
	);
}

export const Card: React.FC<{
	icon?: React.ReactNode;
	title: React.ReactNode;
	hint?: React.ReactNode;
	text?: React.ReactNode;
	actions?: React.ReactNode;
	onClick?: () => void;
}> = ({icon, title, hint, text, actions, onClick}) => (
	<div className={styles.card}>
		{icon}
		<div className={styles.cardText}>
			{onClick ? (
				<button type="button" className={styles.cardLink} onClick={onClick}>
					{title}
				</button>
			) : (
				<b>{title}</b>
			)}
			{hint && <small>{hint}</small>}
			{text && <div className={styles.cardBody}>{text}</div>}
		</div>
		{actions}
	</div>
);

export const IconTile: React.FC<{children: React.ReactNode}> = ({children}) => (
	<span className={styles.iconTile} aria-hidden="true">
		{children}
	</span>
);

/** The TeamDesk mark: six tiles, one of them in the accent colour. */
export const Logo: React.FC<{size?: 'small' | 'card' | 'big'}> = ({size = 'small'}) => (
	<span className={cx(styles.logo, size === 'big' && styles.logoBig, size === 'card' && styles.logoCard)} aria-hidden="true">
		<i />
		<i />
		<i />
		<i />
		<i />
	</span>
);
