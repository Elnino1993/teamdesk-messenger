// SPDX-License-Identifier: AGPL-3.0-or-later

import {msg} from '@lingui/core/macro';
import type React from 'react';

export const APPLICATION_ICON_DESCRIPTOR = msg({
	message: '{productName} application icon',
	comment: 'Accessible label for the Fluxer application icon.',
});

export const FluxerIconMark = (props: React.SVGProps<SVGSVGElement>) => (
	<svg
		xmlns="http://www.w3.org/2000/svg"
		viewBox="0 0 512 512"
		role="img"
		data-flx="ui.icons.fluxer-icon.img"
		{...props}
	>
		<rect fill="#111114" height={512} rx={112} width={512} data-flx="ui.icons.fluxer-icon.rect" />
		<g transform="translate(116 116) scale(14)" data-flx="ui.icons.fluxer-icon.path">
			<rect x={0} y={0} width={6} height={6} rx={1.5} fill="#fff" />
			<rect x={7} y={0} width={6} height={6} rx={1.5} fill="#fff" fillOpacity={0.5} />
			<rect x={14} y={0} width={6} height={6} rx={1.5} fill="#fff" fillOpacity={0.25} />
			<rect x={0} y={7} width={6} height={6} rx={1.5} fill="#fff" fillOpacity={0.5} />
			<rect x={7} y={7} width={6} height={6} rx={1.5} fill="#4b82f5" />
			<rect x={0} y={14} width={6} height={6} rx={1.5} fill="#fff" fillOpacity={0.25} />
		</g>
	</svg>
);
