// What wp_admin_get_network_users_delete() answers (wp-includes/admin/network-users-page.php),
// built for the network delete confirmation's component tests, and the page mounted the way the
// router mounts it. A test passes what differs.
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

/** A site of a user being deleted: with content (and whom it may go to) or without. */
export const site = ( id, { name = 'Site ' + id, hasContent = true, reassign = null } = {} ) => ( {
	id,
	name,
	url: 'http://localhost:8891/site-' + id + '/',
	hasContent,
	reassign: hasContent ? ( reassign ?? [ { id: 20 + id, label: 'Member ' + ( 20 + id ) + ' (member' + ( 20 + id ) + ')' } ] ) : [],
} );

/** A user being deleted. */
export const user = ( id, { login = 'user' + id, sites = [ site( 2 ), site( 3 ) ], noSites = false } = {} ) => ( {
	id,
	login,
	legend: '<strong>' + login + '</strong> (ID #' + id + '): What should be done with the content owned by this user?',
	sites,
	noSites,
} );

export const TEXTS = {
	site: 'Site: %s',
	noContent: 'This user does not have any content.',
	noSites: 'User has no sites or content and will be deleted.',
	delete: 'Delete all content.',
	reassign: 'Attribute all content to another user.',
	reassignUser: 'Select a user to attribute the content to.',
	selectUser: 'Select a user',
};

/** The confirmation for one user. `over` replaces any of its keys. */
export const deleteData = ( over = {} ) => ( {
	refusal: null,
	title: 'Users',
	heading: { title: 'Delete Users' },
	intro: 'You have chosen to delete the user from all networks and sites.',
	users: [ user( 7 ) ],
	texts: TEXTS,
	outro: 'Once you hit “Confirm Deletion”, the user will be permanently removed.',
	formHtml: null,
	button: 'Confirm Deletion',
	request: { method: 'DELETE', route: 'wp-admin/v1/network/users?context=network' },
	bodyClasses: [ 'users-php' ],
	...over,
} );

export const loadContracts = () => fillContracts( [ 'network-users-delete' ] );

/** A host that records what the page gives it: notices, speech and the router's targets. */
export function host( location = { origin: 'http://localhost', pathname: '/wp-admin/network/users.php', search: '?action=deleteuser&id=7' } ) {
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

/** Mounts the confirmation (`core/network-users-delete`) with `data`. */
export async function mountDelete( data = deleteData(), record = host() ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/network-users-delete', data, page: { path: 'network/users.php?action=deleteuser&id=7', title: 'Users' } } ) }, {
		provide: record.provide,
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure' ) => Object.assign( new Error( message ), { status, code } );
