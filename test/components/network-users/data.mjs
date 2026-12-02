// What wp_admin_get_network_users_list() and the network Users routes answer
// (wp-includes/admin/network-users-page.php), built for the network Users list's component tests,
// and the page mounted the way the router mounts it. A test passes what differs.
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';
import { column } from '../../helpers/list-table.mjs';

export { column, settle };

/** A user's site in the blogs column (_wp_admin_network_users_list_sites()). */
export const site = ( id, { label = 'site-' + id + '/', classes = [ 'site-1' ], status = [], actions = null } = {} ) => ( {
	id,
	label,
	href: 'network/site-info.php?id=' + id,
	class: classes,
	actions: actions ?? [
		{ key: 'edit', label: 'Edit', href: 'network/site-info.php?id=' + id, classes: [], html: null },
		{ key: 'view', label: 'View', href: 'http://localhost:8891/' + label, classes: status, html: null },
	],
} );

/** The row actions of a user who is not a super admin (_wp_admin_network_users_row_actions()). */
export const actionsOf = ( id ) => [
	{ action: 'edit', label: 'Edit', href: 'network/user-edit.php?user_id=' + id + '&wp_http_referer=%2Fwp-admin%2Fnetwork%2Fusers.php', classes: [], html: null },
	{ action: 'delete', label: 'Delete', href: 'network/users.php?action=deleteuser&id=' + id, classes: [ 'delete' ], html: null },
];

/** A row of the list. `over` replaces any of its keys. */
export const row = ( id, { login = 'user' + id, ...over } = {} ) => ( {
	id,
	classes: [],
	selectable: true,
	checkboxLabel: 'Select ' + login,
	rowHeaderLabel: login,
	username: {
		login,
		superAdmin: false,
		editUrl: 'network/user-edit.php?user_id=' + id + '&wp_http_referer=%2Fwp-admin%2Fnetwork%2Fusers.php',
		avatar: 'http://localhost:8891/avatar/' + id + '.png',
		avatarHtml: null,
	},
	name: 'First' + id + ' Last' + id,
	nameUnknown: false,
	email: { text: login + '@example.org', href: 'mailto:' + login + '@example.org' },
	registered: '2026/11/01 9:00:00 am',
	sites: [ site( 2 ) ],
	rowActions: actionsOf( id ),
	cells: {},
	...over,
} );

/** A super admin's row: no checkbox, " — Super Admin", Edit only. */
export const superRow = ( id, login = 'super' + id ) => row( id, {
	login,
	selectable: false,
	checkboxLabel: null,
	username: { ...row( id, { login } ).username, superAdmin: true },
	rowActions: [ actionsOf( id )[ 0 ] ],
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

/** The views: All and Super Admins. */
export const views = ( current = 'all' ) => [
	view( 'all', 'All', 4, 'network/users.php', current === 'all' ),
	view( 'super', 'Super Admins', 2, 'network/users.php?role=super', current === 'super' ),
];

/** The page's data. `over` replaces any of its keys. */
export const usersData = ( over = {} ) => ( {
	query: {},
	refusal: null,
	title: 'Users',
	headings: { views: 'Filter users list', pagination: 'Users list navigation', list: 'Users list' },
	addNew: { label: 'Add User', path: 'network/user-new.php' },
	searchTitle: null,
	searchTitleMarkup: null,
	messages: [],
	columns: [
		column( 'cb', '' ),
		column( 'username', 'Username', { primary: true, sortable: sortable( 'login', 'network/users.php?orderby=login&order=asc' ) } ),
		column( 'name', 'Name', { sortable: sortable( 'name', 'network/users.php?orderby=name&order=asc' ) } ),
		column( 'email', 'Email', { sortable: sortable( 'email', 'network/users.php?orderby=email&order=asc' ) } ),
		column( 'registered', 'Registered', { sortable: sortable( 'id', 'network/users.php?orderby=id&order=asc' ) } ),
		column( 'blogs', 'Sites' ),
	],
	caption: null,
	classes: [ 'widefat', 'fixed', 'striped', 'table-view-list', 'users-network' ],
	views: views(),
	viewsHtml: null,
	bulkActions: [ { value: 'delete', label: 'Delete' }, { value: 'spam', label: 'Mark as spam' }, { value: 'notspam', label: 'Not spam' } ],
	search: { shown: true, value: '', label: 'Search Users', inputId: 'all-user-search-input', keep: [] },
	pagination: { total: 4, totalText: '4 items', perPage: 20, page: 1, pages: 1, pagesText: '1', links: { first: null, prev: null, next: null, last: null } },
	screenOptions: null,
	items: [ superRow( 1, 'admin' ), row( 2 ), row( 3 ), row( 4 ) ],
	noItems: 'No users found.',
	bodyClasses: [ 'users-php' ],
	...over,
} );

export const loadContracts = () => fillContracts( [ 'network-users', 'list-table', 'list-table-views', 'list-table-search', 'list-table-nav' ] );

/** A host that records what the page gives it: notices, speech and the router's targets. */
export function host( location = { origin: 'http://localhost', pathname: '/wp-admin/network/users.php', search: '' } ) {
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

/** Mounts the network Users page (`core/network-users`) with `data`; `provide` adds to what it injects. */
export async function mountUsers( data = usersData(), record = host(), provide = {} ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/network-users', data, page: { path: 'network/users.php', title: 'Users' } } ) }, {
		provide: { ...record.provide, ...provide },
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** The user IDs of the rows shown, in order. */
export const rowIds = ( wrapper ) => wrapper.findAll( '#the-list > tr' ).map( ( tr ) => Number( String( tr.attributes( 'id' ) ?? '' ).replace( 'user-', '' ) ) );

/** The row of user `id`. */
export const userRowOf = ( wrapper, id ) => wrapper.find( '#the-list > tr#user-' + id );

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure' ) => Object.assign( new Error( message ), { status, code } );
