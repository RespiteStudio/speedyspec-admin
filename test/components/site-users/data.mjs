// What wp_admin_get_site_users() and the Site Users routes answer
// (wp-includes/admin/site-users-page.php), built for Edit Site Users' component tests, and the page
// mounted the way the router mounts it. A test passes what differs.
import { h, shallowRef } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';
import { column } from '../../helpers/list-table.mjs';

export { column, settle };

export const ID = 9;
export const ADD_ROUTE = `wp-admin/v1/network/sites/${ ID }/users?context=network`;
export const BULK_ROUTE = `wp-admin/v1/network/sites/${ ID }/users/bulk?context=network`;
export const SUGGEST_ROUTE = 'wp-admin/v1/users/suggest';

const REFERER = 'wp_http_referer=%2Fwp-admin%2Fnetwork%2Fsite-users.php%3Fid%3D' + ID;

/** The tab strip of the site, Users current and native. */
export const navData = () => ( {
	title: 'Edit Site: Detached 0e7e5e57 users',
	actions: [
		{ label: 'Visit', href: 'http://localhost:8891/detached-s-0e7e5e57-users/' },
		{ label: 'Dashboard', href: 'http://localhost:8891/detached-s-0e7e5e57-users/wp-admin/' },
	],
	tabs: [
		{ id: 'site-info', label: 'Info', path: `network/site-info.php?id=${ ID }`, current: false, native: true },
		{ id: 'site-users', label: 'Users', path: `network/site-users.php?id=${ ID }`, current: true, native: true },
		{ id: 'site-themes', label: 'Themes', path: `network/site-themes.php?id=${ ID }`, current: false, native: false },
		{ id: 'site-settings', label: 'Settings', path: `network/site-settings.php?id=${ ID }`, current: false, native: true },
	],
} );

/** The row actions of a user of the site: Edit, Remove, View, Send password reset. */
export const actionsOf = ( id, login = 'user' + id ) => [
	{ action: 'edit', text: 'Edit', ariaLabel: null, classes: [], url: 'network/user-edit.php?user_id=' + id + '&' + REFERER, request: null },
	{ action: 'remove', text: 'Remove', ariaLabel: null, classes: [ 'submitdelete' ], url: null, request: { method: 'POST', path: `network/sites/${ ID }/users/bulk?context=network`, body: { action: 'remove', users: [ id ] } } },
	{ action: 'view', text: 'View', ariaLabel: 'View posts by ' + login, classes: [], url: 'http://localhost:8891/author/' + login + '/', request: null },
	{ action: 'resetpassword', text: 'Send password reset', ariaLabel: null, classes: [ 'resetpassword' ], url: null, request: { method: 'POST', path: 'users/' + id + '/password-reset?context=network', body: {} } },
];

/** A row of the list. `over` replaces any of its keys. */
export const row = ( id, { login = 'user' + id, ...over } = {} ) => ( {
	id,
	classes: [],
	selectable: true,
	checkboxLabel: 'Select ' + login,
	rowHeaderLabel: login,
	roleClasses: [ 'author' ],
	username: { login, superAdmin: false, editUrl: 'network/user-edit.php?user_id=' + id + '&' + REFERER, avatar: 'https://secure.gravatar.com/avatar/' + id + '?s=32', avatarHtml: null },
	name: 'First' + id + ' Last' + id,
	nameUnknown: false,
	email: { text: login + '@example.org', href: 'mailto:' + login + '@example.org' },
	roles: [ 'Author' ],
	posts: { count: 0, text: '0', url: null, label: null },
	actions: actionsOf( id, login ),
	actionsHtml: null,
	coreActions: null,
	cells: {},
	...over,
} );

export const sortable = ( orderby, url ) => ( { orderby, initialDesc: false, abbr: '', description: '', url } );

/** The site's views: All, Administrator, Author. */
export const views = ( current = 'all' ) => [
	{ key: 'all', label: 'All (3)', labelHtml: 'All <span class="count">(3)</span>', count: 3, url: `network/site-users.php?id=${ ID }`, current: current === 'all' },
	{ key: 'administrator', label: 'Administrator (1)', labelHtml: 'Administrator <span class="count">(1)</span>', count: 1, url: `network/site-users.php?id=${ ID }&role=administrator`, current: current === 'administrator' },
	{ key: 'author', label: 'Author (2)', labelHtml: 'Author <span class="count">(2)</span>', count: 2, url: `network/site-users.php?id=${ ID }&role=author`, current: current === 'author' },
];

/** The site's roles, as the add forms list them. */
export const ROLES = [
	{ value: 'subscriber', label: 'Subscriber' },
	{ value: 'author', label: 'Author' },
	{ value: 'editor', label: 'Editor' },
	{ value: 'administrator', label: 'Administrator' },
];

/** The role change (wp_dropdown_roles(), then No role). */
export const roleChange = () => ( {
	label: 'Change role to…',
	button: 'Change',
	options: [ ...ROLES, { value: 'none', label: '— No role for this site —' } ],
} );

/** The page's data. `over` replaces any of its keys. */
export const siteUsersData = ( over = {} ) => ( {
	refusal: null,
	id: ID,
	query: {},
	title: 'Edit Site: Detached 0e7e5e57 users',
	heading: { title: 'Edit Site: Detached 0e7e5e57 users' },
	bodyClasses: [ 'site-users-php' ],
	nav: navData(),
	headings: { views: 'Filter site users list', pagination: 'Site users list navigation', list: 'Site users list' },
	message: null,
	columns: [
		column( 'cb', '' ),
		column( 'username', 'Username', { primary: true, sortable: sortable( 'login', `network/site-users.php?id=${ ID }&orderby=login&order=asc` ) } ),
		column( 'name', 'Name' ),
		column( 'email', 'Email', { sortable: sortable( 'email', `network/site-users.php?id=${ ID }&orderby=email&order=asc` ) } ),
		column( 'role', 'Role' ),
	],
	caption: null,
	classes: [ 'widefat', 'fixed', 'striped', 'table-view-list', 'users' ],
	views: views(),
	viewsHtml: null,
	bulkActions: [ { value: 'remove', label: 'Remove' }, { value: 'resetpassword', label: 'Send password reset' } ],
	search: { shown: true, value: '', label: 'Search Users', inputId: 'user-search-input', keep: [] },
	pagination: { total: 3, totalText: '3 items', perPage: 20, page: 1, pages: 1, pagesText: '1', links: { first: null, prev: null, next: null, last: null } },
	screenOptions: null,
	roleChange: roleChange(),
	extraNav: { restrict: null, after: null },
	items: [ row( 1, { login: 'admin', roles: [ 'Administrator' ], roleClasses: [ 'administrator' ] } ), row( 2 ), row( 3 ) ],
	noItems: 'No users found.',
	afterListHtml: null,
	addExisting: { suggest: { enabled: true, siteId: ID, type: 'add', field: 'user_login' }, roles: ROLES, defaultRole: 'subscriber' },
	addNew: { roles: ROLES, defaultRole: 'subscriber', note: 'A password reset link will be sent to the user via email.' },
	requests: {
		add: { method: 'POST', route: ADD_ROUTE },
		bulk: { method: 'POST', route: BULK_ROUTE },
	},
	...over,
} );

export const loadContracts = () => fillContracts( [ 'site-users', 'site-edit-nav', 'list-table', 'list-table-views', 'list-table-search', 'list-table-nav' ] );

/** A host that records what the page gives it: notices, speech and the router's targets. */
export function host( location = { origin: 'http://localhost', pathname: '/wp-admin/network/site-users.php', search: `?id=${ ID }` } ) {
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
		userSuggestDelay: 0,
	};
	return record;
}

/**
 * Mounts Edit Site Users (`core/site-users`) with `data`; `provide` adds to what it injects.
 * `wrapper.showData( next )` gives the page new data, as the router does when it reads it again.
 */
export async function mountSiteUsers( data = siteUsersData(), record = host(), provide = {} ) {
	const shown = shallowRef( data );
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/site-users', data: shown.value, page: { path: `network/site-users.php?id=${ ID }`, title: 'Edit Site' } } ) }, {
		provide: { ...record.provide, ...provide },
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	wrapper.showData = async ( next ) => {
		shown.value = next;
		await settle();
	};
	return wrapper;
}

/** The user IDs of the rows shown, in order. */
export const rowIds = ( wrapper ) => wrapper.findAll( '#the-list > tr' ).map( ( tr ) => Number( String( tr.attributes( 'id' ) ).replace( 'user-', '' ) ) );

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure', data = {} ) => Object.assign( new Error( message ), { status, code, data: { status, ...data } } );
