// What wp_admin_get_sites_list() and the network Sites routes answer
// (wp-includes/admin/sites-page.php), built for the All Sites list's component tests, and the page
// mounted the way the router mounts it. A test passes what differs.
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';
import { column } from '../../helpers/list-table.mjs';

export { column, settle };

const action = ( id, label, { path = null, href = null, markup = null } = {} ) => ( { id, label, ariaLabel: null, path, href, request: null, markup } );

/** The row actions of a site other than the main site (_wp_admin_sites_row_actions()). */
export const actionsOf = ( id, query = '' ) => [
	action( 'edit', 'Edit', { path: 'network/site-info.php?id=' + id } ),
	action( 'backend', 'Dashboard', { href: 'http://localhost:8891/site-' + id + '/wp-admin/' } ),
	action( 'deactivate', 'Flag for Deletion', { path: 'network/sites.php?action=confirm&action2=deactivateblog&id=' + id + query } ),
	action( 'archive', 'Archive', { path: 'network/sites.php?action=confirm&action2=archiveblog&id=' + id + query } ),
	action( 'spam', 'Spam', { path: 'network/sites.php?action=confirm&action2=spamblog&id=' + id + query } ),
	action( 'delete', 'Delete Permanently', { path: 'network/sites.php?action=confirm&action2=deleteblog&id=' + id + query } ),
	action( 'visit', 'Visit', { href: 'http://localhost:8891/site-' + id + '/' } ),
];

/** The main site's row actions: Edit, Dashboard and Visit only. */
export const mainActions = () => [
	action( 'edit', 'Edit', { path: 'network/site-info.php?id=1' } ),
	action( 'backend', 'Dashboard', { href: 'http://localhost:8891/wp-admin/' } ),
	action( 'visit', 'Visit', { href: 'http://localhost:8891/' } ),
];

export { action };

/** A row of the list. `over` replaces any of its keys. */
export const row = ( id, { url = 'localhost:8891/site-' + id, ...over } = {} ) => ( {
	id,
	classes: [],
	selectable: true,
	checkboxLabel: 'Select ' + url,
	rowHeaderLabel: 'Site ' + id,
	cells: {
		blogname: { url, path: 'network/site-info.php?id=' + id, states: [] },
		lastupdated: { text: '2026/11/28 4:05:06 pm', never: false },
		registered: { text: '2026/11/01 9:00:00 am' },
		users: { count: 2, text: '2', path: 'network/site-users.php?id=' + id },
	},
	rowActions: actionsOf( id ),
	...over,
} );

/** The main site's row: no checkbox, the Main state, three actions. */
export const mainRow = () => row( 1, {
	url: 'localhost:8891',
	selectable: false,
	checkboxLabel: null,
	cells: {
		blogname: { url: 'localhost:8891', path: 'network/site-info.php?id=1', states: [ { key: 'main', label: 'Main' } ] },
		lastupdated: { text: '2026/11/28 4:05:06 pm', never: false },
		registered: { text: '—' },
		users: { count: 1, text: '1', path: 'network/site-users.php?id=1' },
	},
	rowActions: mainActions(),
} );

export const sortable = ( orderby, url, initialDesc = false ) => ( { orderby, initialDesc, abbr: '', description: '', url } );

const view = ( key, word, count, url, current ) => ( {
	key,
	label: word + ' (' + count + ')',
	format: word + ' <span class="count">(%s)</span>',
	count,
	countText: String( count ),
	countClass: 'count',
	url,
	current,
} );

/** The views with sites: All, Public, Archived, Spam. */
export const views = ( current = 'all' ) => [
	view( 'all', 'All', 4, 'network/sites.php', current === 'all' ),
	view( 'public', 'Public', 4, 'network/sites.php?status=public', current === 'public' ),
	view( 'archived', 'Archived', 1, 'network/sites.php?status=archived', current === 'archived' ),
	view( 'spam', 'Spam', 1, 'network/sites.php?status=spam', current === 'spam' ),
];

/** The page's data. `over` replaces any of its keys. */
export const sitesData = ( over = {} ) => ( {
	query: {},
	refusal: null,
	title: 'Sites',
	headings: { views: 'Filter items list', pagination: 'Sites list navigation', list: 'Sites list' },
	addNew: { label: 'Add Site', path: 'network/site-new.php' },
	searchTitle: null,
	searchTitleMarkup: null,
	message: null,
	columns: [
		column( 'cb', '' ),
		column( 'blogname', 'URL', { primary: true, sortable: sortable( 'blogname', 'network/sites.php?orderby=blogname&order=asc' ) } ),
		column( 'lastupdated', 'Last Updated', { sortable: sortable( 'lastupdated', 'network/sites.php?orderby=lastupdated&order=desc', true ) } ),
		column( 'registered', 'Registered', { sortable: sortable( 'blog_id', 'network/sites.php?orderby=blog_id&order=desc', true ) } ),
		column( 'users', 'Users' ),
	],
	caption: null,
	classes: [ 'widefat', 'fixed', 'striped', 'table-view-list', 'sites' ],
	views: views(),
	viewsHtml: null,
	bulkActions: [ { value: 'delete', label: 'Delete' }, { value: 'spam', label: 'Mark as spam' }, { value: 'notspam', label: 'Not spam' } ],
	search: { shown: true, value: '', label: 'Search Sites', inputId: 'site-search-input', keep: [] },
	pagination: { total: 4, totalText: '4 items', perPage: 20, page: 1, pages: 1, pagesText: '1', links: { first: null, prev: null, next: null, last: null } },
	screenOptions: null,
	extraNav: { restrict: null, after: null },
	items: [ mainRow(), row( 2 ), row( 3 ), row( 4 ) ],
	noItems: 'No sites found.',
	bodyClasses: [ 'sites-php' ],
	...over,
} );

export const loadContracts = () => fillContracts( [ 'sites', 'list-table', 'list-table-views', 'list-table-search', 'list-table-nav' ] );

/** A host that records what the page gives it: notices, speech and the router's targets. */
export function host( location = { origin: 'http://localhost', pathname: '/wp-admin/network/sites.php', search: '' } ) {
	const record = { notices: [], spoken: [], followed: [], navigated: [], refreshed: 0, titles: [] };
	record.provide = {
		notices: { add: ( notice ) => record.notices.push( notice ) },
		speak: ( message ) => record.spoken.push( message ),
		router: {
			navigate: async ( url ) => record.navigated.push( url ),
			follow: async ( answer ) => record.followed.push( answer ),
			refresh: async () => {
				record.refreshed++;
			},
		},
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		pageLocation: location,
	};
	return record;
}

/** Mounts the All Sites page (`core/sites`) with `data`; `provide` adds to what it injects. */
export async function mountSites( data = sitesData(), record = host(), provide = {} ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/sites', data, page: { path: 'network/sites.php', title: 'Sites' } } ) }, {
		provide: { ...record.provide, ...provide },
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** The site IDs of the rows shown, in order (each row's Edit link). */
export const rowIds = ( wrapper ) => wrapper.findAll( '#the-list > tr' ).map( ( tr ) => Number( ( tr.find( 'td.column-blogname a.edit, th.column-blogname a.edit' ).attributes( 'href' ) ?? '' ).split( 'id=' )[ 1 ] ) );

/** The row of site `id`. */
export const siteRowOf = ( wrapper, id ) => wrapper.findAll( '#the-list > tr' ).find( ( tr ) => tr.find( '.column-blogname a.edit' ).attributes( 'href' ) === '/wp-admin/network/site-info.php?id=' + id );

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure' ) => Object.assign( new Error( message ), { status, code } );
