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

/** A credits `people` group. */
export const peopleGroup = ( slug, title, compact, people ) => ( { slug, title, type: 'people', compact, people } );
export const person = ( username, name, title = null ) => ( {
	username,
	name,
	profileUrl: 'https://profiles.wordpress.org/' + username + '/',
	avatar: { src: 'https://secure.gravatar.com/avatar/' + username + '?s=160', src2x: 'https://secure.gravatar.com/avatar/' + username + '?s=320' },
	title,
} );

/** The credits of an answer with the four blocks. */
export const fullCredits = () => ( { blocks: [
	{ id: 'core', groups: [
		peopleGroup( 'core-developers', 'Project Leadership', false, [ person( 'matt', 'Matt Mullenweg', 'Project Lead' ), person( 'ana', 'Ana Díaz', null ) ] ),
		peopleGroup( 'contributing-developers', null, true, [ person( 'bob', 'Bob' ) ] ),
	] },
	{ id: 'props', groups: [
		peopleGroup( 'props', 'Core Contributors to WordPress 6.5', true, [ person( 'cy', 'Cy' ) ] ),
	] },
	{ id: 'translators', groups: [
		{ slug: 'validators', title: 'Translators', type: 'list', markup: '<a href="https://profiles.wordpress.org/dee/">Dee</a>, <a href="https://profiles.wordpress.org/eli/">Eli</a>' },
	] },
	{ id: 'libraries', groups: [
		{ slug: 'libraries', title: 'External Libraries', type: 'libraries', markup: '<a href="https://example.org/lib">Lib</a>, <a href="javascript:window.__ran=1">Bad</a>' },
	] },
] } );

export const loadContracts = () => fillContracts( [ 'about' ] );

/** Mounts the page (`core/about`) with `data`, the way the router mounts it. */
export async function mountAbout( data = aboutData(), { provide = {}, path = 'about.php' } = {} ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/about', data, page: { path, title: data.title } } ) }, { provide: { frameChannel: null, ...provide }, attachTo: document.body } );
	await settle();
	return wrapper;
}
