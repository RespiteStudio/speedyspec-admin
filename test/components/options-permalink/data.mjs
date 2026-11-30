// Page data of Permalink Settings, as wp-admin/v1/settings/permalink returns it (Task 1's shape), shared by the
// component tests of this folder. Not a test file.
//
// As every settings answer, the field values are at the top level, as the controls show them: `selection` (the
// checked radio button's value, or `custom`), `permalink_structure` (the `/blog`-stripped structure, as
// `custom.value`), `category_base`, `tag_base` and, when random content redirect is enabled, `wp_random_base`;
// `unshown` names every core field. Beside them: `structures`, `checked`, `custom`, `tags`, `optional`, `rules`,
// `nginxHelp`, `legacySections`, `title` and `bodyClasses`.
import { h } from 'vue';
import { expect } from '@jest/globals';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

export const HOME = 'http://example.org';

export const STRUCTURES = [
	{ id: 'plain', label: 'Plain', value: '', example: HOME + '/?p=123' },
	{ id: 'day-name', label: 'Day and name', value: '/%year%/%monthnum%/%day%/%postname%/', example: HOME + '/2026/11/28/sample-post/' },
	{ id: 'month-name', label: 'Month and name', value: '/%year%/%monthnum%/%postname%/', example: HOME + '/2026/11/sample-post/' },
	{ id: 'numeric', label: 'Numeric', value: '/archives/%post_id%', example: HOME + '/archives/123' },
	{ id: 'post-name', label: 'Post name', value: '/%postname%/', example: HOME + '/sample-post/' },
];

/** A tag as the endpoint sends it: its texts already formatted, as plain text. */
export const tag = ( name, explanation ) => ( {
	tag: name,
	label: `${ name } ${ explanation }`,
	added: `${ name } added to permalink structure`,
	removed: `${ name } removed from permalink structure`,
	used: `${ name } (already used in permalink structure)`,
} );

export const TAGS = [
	tag( 'year', '(The year of the post, four digits, for example 2004.)' ),
	tag( 'monthnum', '(Month of the year, for example 05.)' ),
	tag( 'day', '(Day of the month, for example 28.)' ),
	tag( 'post_id', '(The unique ID of the post, for example 423.)' ),
	tag( 'postname', '(The sanitized post title (slug).)' ),
	tag( 'category', '(Category slug. Nested sub-categories appear as nested directories in the URL.)' ),
];

export const CORE_FIELDS = [ 'selection', 'permalink_structure', 'category_base', 'tag_base' ];

export const permalinkData = ( overrides = {} ) => ( {
	title: 'Permalink Settings',
	bodyClasses: [ 'options-permalink-php' ],
	selection: '/%postname%/',
	permalink_structure: '/%postname%/',
	category_base: '',
	tag_base: '',
	unshown: [ ...CORE_FIELDS ],
	structures: STRUCTURES,
	checked: 'post-name',
	custom: { value: '/%postname%/', urlBase: HOME },
	tags: TAGS,
	optional: { blogPrefix: '', categoryBase: '', tagBase: '', randomBase: null, urlBase: HOME },
	rules: null,
	nginxHelp: false,
	legacySections: { sections: [], scripts: [], styles: [] },
	...overrides,
} );

/** The main site of a subdirectory network: the `/blog` prefix, and random content redirect enabled. */
export const networkData = ( overrides = {} ) => permalinkData( {
	selection: 'custom',
	permalink_structure: '/%year%/%postname%/',
	checked: 'custom',
	custom: { value: '/%year%/%postname%/', urlBase: HOME + '/blog' },
	category_base: '/topics',
	tag_base: '',
	wp_random_base: '/surprise',
	unshown: [ ...CORE_FIELDS, 'wp_random_base' ],
	optional: { blogPrefix: '/blog', categoryBase: '/topics', tagBase: '', randomBase: '/surprise', urlBase: HOME + '/blog' },
	...overrides,
} );

/** Mounts core/options-permalink with the data. The contracts must have been filled (see fillContracts). */
export async function permalinkPage( data, provide = {} ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/options-permalink', data, page: { path: 'options-permalink.php', title: 'Permalink Settings' } } ) }, {
		provide: { notices: { add: () => 'n1' }, pageState: { setDirty: () => {}, isDirty: () => false }, ...provide },
	} );
	await settle();
	expect( wrapper.find( '#permalink_structure' ).exists() ).toBe( true );
	return wrapper;
}

/** The contracts every test of the folder fills. */
export const CONTRACTS = [ 'options-permalink', 'form-table', 'settings-field' ];
