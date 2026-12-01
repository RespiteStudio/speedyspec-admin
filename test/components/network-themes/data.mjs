// What wp_admin_get_network_themes() and the network Themes routes answer
// (wp-includes/admin/network-themes-page.php, class-wp-rest-admin-network-themes-controller.php),
// built for the network Themes list's component tests, and the page mounted the way the router
// mounts it. A test passes what differs.
import { h, isRef } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';
import { column } from '../../helpers/list-table.mjs';

export { column, settle };

export const STATUS = 'network/themes/status?context=network';
export const BULK = 'network/themes/bulk?context=network';
export const DELETE = 'themes/delete?context=network';
export const UPDATE = 'themes/update?context=network';
export const AUTO = 'themes/auto-updates?context=network';

const request = ( route, body ) => ( { method: 'POST', route, body } );

/** The core actions of a theme: Network Enable and Delete, or Network Disable. */
export const actionsOf = ( stylesheet, name, { allowed = false, deletable = true, list = {} } = {} ) => {
	if ( allowed ) {
		return [ { action: 'disable', text: 'Network Disable', ariaLabel: 'Network Disable ' + name, request: request( STATUS, { stylesheet, action: 'disable', list } ), confirm: null } ];
	}
	return [
		{ action: 'enable', text: 'Network Enable', ariaLabel: 'Network Enable ' + name, request: request( STATUS, { stylesheet, action: 'enable', list } ), confirm: null },
		...( deletable ? [ { action: 'delete', text: 'Delete', ariaLabel: 'Delete ' + name, request: request( DELETE, { stylesheet, screen: 'themes-network', query: list } ), confirm: 'Are you sure you want to delete ' + name + '?' } ] : [] ),
	];
};

/** The auto-updates cell of a theme that may be auto-updated. */
export const autoUpdate = ( stylesheet, enabled = false, over = {} ) => {
	const text = enabled ? 'Disable auto-updates' : 'Enable auto-updates';
	return {
		enabled,
		text,
		toggle: { label: text, request: request( AUTO, { stylesheet, state: enabled ? 'disable' : 'enable' } ) },
		nextUpdate: null,
		nextUpdateShown: false,
		html: null,
		...over,
	};
};

/** The update row of a theme with an update to `version`. */
export const update = ( stylesheet, name, version = '2.0', over = {} ) => ( {
	message: 'There is a new version of ' + name + ' available. <a href="https://example.org/themes/' + stylesheet + '/" >View version ' + version + ' details</a> or <a href="#" >update now</a>.',
	version,
	compatible: true,
	request: request( UPDATE, { stylesheet, screen: 'themes-network', query: {} } ),
	extraHtml: null,
	...over,
} );

/** A row of the list. `over` replaces any of its keys. */
export const row = ( stylesheet, { name = 'Theme ' + stylesheet, allowed = false, deletable = true, ...over } = {} ) => ( {
	id: stylesheet,
	name,
	classes: [ allowed ? 'active' : 'inactive' ],
	checkbox: { selectable: true, label: 'Select ' + name },
	actions: actionsOf( stylesheet, name, { allowed, deletable } ),
	actionsHtml: null,
	error: null,
	description: 'The theme ' + stylesheet + '.',
	meta: [
		{ kind: 'version', text: 'Version 1.0', url: null, ariaLabel: null },
		{ kind: 'author', text: 'By Author', url: null, ariaLabel: null },
	],
	metaHtml: null,
	autoUpdate: autoUpdate( stylesheet ),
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
	url: 'network/themes.php?theme_status=' + key,
	current,
} );

/** The views: All, Enabled, Disabled, Auto-updates Enabled and Disabled. */
export const views = ( current = 'all', { all = 3, enabled = 1, disabled = 2, autoOn = 0, autoOff = 3 } = {} ) => [
	view( 'all', 'All', all, current === 'all' ),
	view( 'enabled', 'Enabled', enabled, current === 'enabled' ),
	view( 'disabled', 'Disabled', disabled, current === 'disabled' ),
	view( 'auto-update-enabled', 'Auto-updates Enabled', autoOn, current === 'auto-update-enabled' ),
	view( 'auto-update-disabled', 'Auto-updates Disabled', autoOff, current === 'auto-update-disabled' ),
];

export const BULK_ACTIONS = [
	{ value: 'enable-selected', label: 'Enable' },
	{ value: 'disable-selected', label: 'Disable' },
	{ value: 'update-selected', label: 'Update' },
	{ value: 'delete-selected', label: 'Delete' },
	{ value: 'enable-auto-update-selected', label: 'Enable Auto-updates' },
	{ value: 'disable-auto-update-selected', label: 'Disable Auto-updates' },
];

const sortable = ( url ) => ( { orderby: 'name', initialDesc: false, abbr: 'Theme', description: 'Table ordered by Theme Name.', url } );

/** The page's data. `over` replaces any of its keys. */
export const themesData = ( over = {} ) => ( {
	context: 'network',
	query: {},
	refusal: null,
	title: 'Themes',
	headings: { views: 'Filter themes list', pagination: 'Themes list navigation', list: 'Themes list' },
	heading: { addNew: { label: 'Add Theme', path: 'network/theme-install.php' }, search: null },
	messages: [],
	columns: [
		column( 'cb', '' ),
		column( 'name', 'Theme', { primary: true, sortable: sortable( 'network/themes.php?orderby=name&order=asc' ) } ),
		column( 'description', 'Description' ),
		column( 'auto-updates', 'Automatic Updates' ),
	],
	caption: null,
	classes: [ 'widefat', 'plugins' ],
	views: views(),
	viewsHtml: null,
	bulkActions: BULK_ACTIONS,
	search: { shown: true, value: '', label: 'Search installed themes', inputId: 'theme-search-input', keep: [] },
	pagination: { total: 3, totalText: '3 items', perPage: 999, page: 1, pages: 1, pagesText: '1', links: { first: null, prev: null, next: null, last: null } },
	screenOptions: null,
	items: [ row( 'alpha', { allowed: true } ), row( 'beta' ), row( 'gamma' ) ],
	noItems: 'No themes found.',
	brokenNote: null,
	bodyClasses: [ 'themes-php' ],
	bulkRequest: { method: 'POST', route: BULK },
	...over,
} );

/** The `themes-network` answer builder part of an update or delete: the fresh row, views and counts. */
export const answerPart = ( over = {} ) => ( {
	row: null,
	views: views( 'all', { all: 2, enabled: 1, disabled: 1, autoOff: 2 } ),
	counts: { all: 2, enabled: 1, disabled: 1 },
	menuCounts: { 'themes.php': 0 },
	...over,
} );

export const loadContracts = () => fillContracts( [ 'network-themes', 'list-table-views', 'list-table-search', 'list-table-nav', 'filesystem-credentials' ] );

/** A host that records what the page gives it: notices, speech, the router's targets and the frame's counts. */
export function host( location = { origin: 'http://localhost', pathname: '/wp-admin/network/themes.php', search: '' } ) {
	const record = { notices: [], spoken: [], followed: [], navigated: [], refreshed: 0, menuCounts: [], titles: [] };
	record.provide = {
		notices: { add: ( notice ) => record.notices.push( notice ) },
		speak: ( message, politeness ) => record.spoken.push( politeness ? [ message, politeness ] : message ),
		router: {
			navigate: async ( url, options ) => record.navigated.push( options ? [ url, options ] : url ),
			follow: async ( answer ) => record.followed.push( answer ),
			refresh: async () => {
				record.refreshed++;
			},
		},
		frameChannel: { setMenuCounts: ( counts ) => record.menuCounts.push( counts ), setTitle: ( title ) => record.titles.push( title ) },
		pageLocation: location,
	};
	return record;
}

/** Mounts the network Themes page (`core/network-themes`) with `data` (or a ref of it); `provide` adds to what it injects. */
export async function mountThemes( data = themesData(), record = host(), provide = {} ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/network-themes', data: isRef( data ) ? data.value : data, page: { path: 'network/themes.php', title: 'Themes' } } ) }, {
		provide: { ...record.provide, ...provide },
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** The stylesheets of the theme rows shown, in order. */
export const rowIds = ( wrapper ) => wrapper.findAll( '#the-list > tr[data-slug]:not(.plugin-update-tr):not(.plugin-deleted-tr)' ).map( ( tr ) => tr.attributes( 'data-slug' ) );

/** A theme's main row. */
export const themeRow = ( wrapper, stylesheet ) => wrapper.find( '#the-list > tr[data-slug="' + stylesheet + '"]:not(.plugin-update-tr):not(.plugin-deleted-tr)' );

/** A theme's update row. */
export const updateRow = ( wrapper, stylesheet ) => wrapper.find( '#the-list > tr.plugin-update-tr[data-slug="' + stylesheet + '"]' );

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure', data = null ) => Object.assign( new Error( message ), { status, code, data } );

/** The `fs_credentials_required` error a package route answers without credentials. */
export const credentialsError = () => apiError( 'Filesystem credentials are required.', 400, 'fs_credentials_required', {
	status: 400,
	form: {
		heading: 'Connection Information',
		headingLevel: 1,
		description: 'To perform the requested action, WordPress needs to access your web server.',
		error: null,
		labels: { username: 'FTP Username', password: 'FTP Password' },
		types: [ { value: 'ftp', label: 'FTP' } ],
		connectionType: 'ftp',
		hostname: '',
		username: '',
		publicKey: '',
		privateKey: '',
		hostnameLocked: false,
		usernameLocked: false,
		passwordLocked: false,
		connectionTypeLocked: false,
		publicKeyLocked: false,
		privateKeyLocked: false,
	},
} );
