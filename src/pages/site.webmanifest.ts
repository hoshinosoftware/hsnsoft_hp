import type { APIRoute } from 'astro';
import { SITE_TITLE } from '../consts';
import { withBase } from '../utils/url';

/** Android のホーム画面などで使うアイコンを伝える Web App Manifest */
export const GET: APIRoute = () => {
	const manifest = {
		name: SITE_TITLE,
		short_name: SITE_TITLE,
		start_url: withBase('/'),
		display: 'browser',
		icons: [192, 512].map((size) => ({
			src: withBase(`/favicon/favicon-${size}.png`),
			sizes: `${size}x${size}`,
			type: 'image/png',
		})),
	};
	return new Response(JSON.stringify(manifest, null, '\t'), {
		headers: { 'Content-Type': 'application/manifest+json' },
	});
};
