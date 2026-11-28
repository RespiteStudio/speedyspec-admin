// What the About page's data gives (the `core/about` contract; wp-includes/admin/about-page.php),
// built for the About component tests, and the page mounted the way the router mounts it.
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

// A string a third party might put in a title or a link (Review Focus 4): text, never markup.
export const HOSTILE = 'O\'Brien & <img src=x onerror="window.__ran=1">';

export const HEADINGS = {
	about: 'Welcome to WordPress 6.5',
	credits: 'Contributors',
	freedoms: 'The Four Freedoms',
	privacy: 'Privacy',
	contribute: 'Get Involved',
};
export const TITLES = { about: 'About', credits: 'Credits', freedoms: 'Freedoms', privacy: 'Privacy', contribute: 'Get Involved' };

/** The data of one tab in one admin. `over` replaces any of its keys. */
export const aboutData = ( tab = 'about', context = 'site', over = {} ) => ( {
	tab,
	context,
	title: TITLES[ tab ],
	bodyClasses: [ ( tab === 'about' ? 'about' : tab ) + '-php' ],
	heading: { title: HEADINGS[ tab ], inPage: true },
	...( tab === 'about' ? {
		release: '6.5',
		version: { display: '6.5', major: '6.5' },
		releaseLinks: { releaseNotes: 'https://wordpress.org/documentation/wordpress-version/version-6-5/', fieldGuide: 'https://make.wordpress.org/core/2024/03/04/wordpress-6-5-field-guide/', releasePage: 'https://wordpress.org/news/2024/03/regina/' },
		returnLinks: [ { path: 'update-core.php', label: 'Go to Updates' } ],
	} : {} ),
	...( tab === 'credits' ? { credits: null } : {} ),
	...( tab === 'freedoms' ? { links: { plugins: { path: 'plugins.php' }, themes: { path: 'themes.php' } } } : {} ),
	...over,
} );

export const loadContracts = () => fillContracts( [ 'about' ] );

/** Mounts the page (`core/about`) with `data`, the way the router mounts it. */
export async function mountAbout( data = aboutData(), { provide = {}, path = 'about.php' } = {} ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/about', data, page: { path, title: data.title } } ) }, { provide: { frameChannel: null, ...provide }, attachTo: document.body } );
	await settle();
	return wrapper;
}
