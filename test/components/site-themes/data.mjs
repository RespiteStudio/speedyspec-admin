// What wp_admin_get_site_themes() and the Site Themes routes answer
// (wp-includes/admin/network-themes-page.php, class-wp-rest-admin-network-themes-controller.php),
// built for Edit Site Themes' component tests, and the page mounted the way the router mounts it.
// A test passes what differs.
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';
import { column } from '../../helpers/list-table.mjs';

export { column, settle };

export const ID = 9;
export const STATUS = `network/sites/${ ID }/themes/status?context=network`;
export const BULK = `network/sites/${ ID }/themes/bulk?context=network`;
export const TITLE = 'Edit Site: Detached 0e7f0a11 themes';

const request = ( route, body ) => ( { method: 'POST', route, body } );

/** The tab strip of the site, Themes current and native. */
export const navData = () => ( {
	title: TITLE,
	actions: [
		{ label: 'Visit', href: 'http://localhost:8891/detached-s-0e7f0a11-themes/' },
		{ label: 'Dashboard', href: 'http://localhost:8891/detached-s-0e7f0a11-themes/wp-admin/' },
	],
	tabs: [
		{ id: 'site-info', label: 'Info', path: `network/site-info.php?id=${ ID }`, current: false, native: true },
		{ id: 'site-users', label: 'Users', path: `network/site-users.php?id=${ ID }`, current: false, native: true },
		{ id: 'site-themes', label: 'Themes', path: `network/site-themes.php?id=${ ID }`, current: true, native: true },
		{ id: 'site-settings', label: 'Settings', path: `network/site-settings.php?id=${ ID }`, current: false, native: true },
	],
} );

/** The core action of a theme on the tab: Enable, or Disable when the site allows it. */
export const actionsOf = ( stylesheet, name, { allowed = false, list = {} } = {} ) => [
	allowed
		? { action: 'disable', text: 'Disable', ariaLabel: 'Disable ' + name, request: request( STATUS, { stylesheet, action: 'disable', list } ), confirm: null }
		: { action: 'enable', text: 'Enable', ariaLabel: 'Enable ' + name, request: request( STATUS, { stylesheet, action: 'enable', list } ), confirm: null },
];

/** A row of the tab. `over` replaces any of its keys. */
export const row = ( stylesheet, { name = 'Theme ' + stylesheet, allowed = false, list = {}, ...over } = {} ) => ( {
	id: stylesheet,
	name,
	classes: [ allowed ? 'active' : 'inactive' ],
	checkbox: { selectable: true, label: 'Select ' + name },
	actions: actionsOf( stylesheet, name, { allowed, list } ),
	actionsHtml: null,
	error: null,
	description: 'The theme ' + stylesheet + '.',
	meta: [
		{ kind: 'version', text: 'Version 1.0', url: null, ariaLabel: null },
		{ kind: 'author', text: 'By Author', url: null, ariaLabel: null },
	],
	metaHtml: null,
	autoUpdate: null,
	update: null,
	activeLabel: null,
	afterHtml: null,
	cells: [],
	...over,
} );

const view = ( key, word, count, current ) => ( {
	key,
	label: word + ' (' + count + ')',
	labelHtml: word + ' <span class="count">(' + count + ')</span>',
	count,
	url: `network/site-themes.php?id=${ ID }&theme_status=` + key,
	current,
} );

/** The views: All, Enabled, Disabled. */
export const views = ( current = 'all', { all = 3, enabled = 1, disabled = 2 } = {} ) => [
	view( 'all', 'All', all, current === 'all' ),
	view( 'enabled', 'Enabled', enabled, current === 'enabled' ),
	view( 'disabled', 'Disabled', disabled, current === 'disabled' ),
];

export const BULK_ACTIONS = [
	{ value: 'enable-selected', label: 'Enable' },
	{ value: 'disable-selected', label: 'Disable' },
];

const sortable = ( url ) => ( { orderby: 'name', initialDesc: false, abbr: 'Theme', description: 'Table ordered by Theme Name.', url } );

/** The tab's data. `over` replaces any of its keys. */
export const themesData = ( over = {} ) => ( {
	context: 'network',
	query: {},
	refusal: null,
	id: ID,
	title: TITLE,
	heading: { title: TITLE },
	actions: navData().actions,
	nav: navData(),
	note: 'Network enabled themes are not shown on this screen.',
	headings: { views: 'Filter site themes list', pagination: 'Site themes list navigation', list: 'Site themes list' },
	messages: [],
	columns: [
		column( 'cb', '' ),
		column( 'name', 'Theme', { primary: true, sortable: sortable( `network/site-themes.php?id=${ ID }&orderby=name&order=asc` ) } ),
		column( 'description', 'Description' ),
	],
	caption: null,
	classes: [ 'widefat', 'plugins' ],
	views: views(),
	viewsHtml: null,
	bulkActions: BULK_ACTIONS,
	search: { shown: true, value: '', label: 'Search installed themes', inputId: 'theme-search-input', keep: [] },
	pagination: { total: 3, totalText: '3 items', perPage: 999, page: 1, pages: 1, pagesText: '1', links: { first: null, prev: null, next: null, last: null } },
	screenOptions: null,
	items: [ row( 'alpha', { allowed: true } ), row( 'beta', { activeLabel: 'Active Theme' } ), row( 'gamma' ) ],
	noItems: 'No themes found.',
	brokenNote: null,
	bodyClasses: [ 'site-themes-php' ],
	bulkRequest: { method: 'POST', route: BULK },
	...over,
} );

export const loadContracts = () => fillContracts( [ 'site-themes', 'site-edit-nav', 'list-table-views', 'list-table-search', 'list-table-nav' ] );

/** A host that records what the page gives it: notices, speech, the router's targets and the frame's title. */
export function host( location = { origin: 'http://localhost', pathname: '/wp-admin/network/site-themes.php', search: '?id=' + ID } ) {
	const record = { notices: [], spoken: [], followed: [], navigated: [], titles: [] };
	record.provide = {
		notices: { add: ( notice ) => record.notices.push( notice ) },
		speak: ( message, politeness ) => record.spoken.push( politeness ? [ message, politeness ] : message ),
		router: {
			navigate: async ( url, options ) => record.navigated.push( options ? [ url, options ] : url ),
			follow: async ( answer ) => record.followed.push( answer ),
		},
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		pageLocation: location,
	};
	return record;
}

/** Mounts Edit Site's Themes tab (`core/site-themes`) with `data`; `provide` adds to what it injects. */
export async function mountSiteThemes( data = themesData(), record = host(), provide = {} ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/site-themes', data, page: { path: 'network/site-themes.php', title: 'Edit Site' } } ) }, {
		provide: { ...record.provide, ...provide },
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** The stylesheets of the theme rows shown, in order. */
export const rowIds = ( wrapper ) => wrapper.findAll( '#the-list > tr[data-slug]' ).map( ( tr ) => tr.attributes( 'data-slug' ) );

/** A theme's row. */
export const themeRow = ( wrapper, stylesheet ) => wrapper.find( '#the-list > tr[data-slug="' + stylesheet + '"]' );

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure', data = null ) => Object.assign( new Error( message ), { status, code, data } );
