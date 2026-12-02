// What wp_admin_get_sites_confirm() answers (wp-includes/admin/sites-page.php), built for the
// All Sites confirmation's component tests, and the page mounted the way the router mounts it.
// A test passes what differs.
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

/** A status action's confirmation (Archive of site 2, from the list's `status=public` view). */
export const statusData = ( over = {} ) => ( {
	refusal: null,
	title: 'Sites',
	heading: { title: 'Confirm your action' },
	message: { markup: 'You are about to archive the site <strong>localhost:8891/site-2</strong>.' },
	warning: 'Archiving a site makes the site unavailable to its users and visitors. This is a reversible action.',
	button: 'Confirm',
	request: { method: 'POST', route: 'wp-admin/v1/network/sites/2/status?context=network', body: { action: 'archiveblog', query: { status: 'public' } } },
	back: 'network/sites.php?status=public',
	sites: null,
	bodyClasses: [ 'sites-php' ],
	...over,
} );

/** Delete Permanently of site 2. */
export const deleteData = ( over = {} ) => statusData( {
	message: { markup: 'You are about to delete the site <strong>localhost:8891/site-2</strong>.' },
	warning: 'Deleting a site is a permanent action that cannot be undone. This will delete the entire site and its uploads directory.',
	button: 'Delete this site permanently',
	request: { method: 'DELETE', route: 'wp-admin/v1/network/sites?context=network', body: { action: 'deleteblog', ids: [ 2 ], query: {} } },
	back: 'network/sites.php',
	...over,
} );

/** The bulk Delete's confirmation of sites 2 and 3. */
export const bulkData = ( over = {} ) => deleteData( {
	message: { markup: 'You are about to delete the following sites:' },
	button: 'Delete these sites permanently',
	request: { method: 'DELETE', route: 'wp-admin/v1/network/sites?context=network', body: { action: 'delete_sites', ids: [ 2, 3 ], query: { s: 'detached' } } },
	back: 'network/sites.php?s=detached',
	sites: [ { id: 2, address: 'localhost:8891/site-2' }, { id: 3, address: 'localhost:8891/site-3' } ],
	...over,
} );

export const loadContracts = () => fillContracts( [ 'sites-confirm' ] );

/** A host that records what the page gives it: notices, speech and the router's targets. */
export function host( location = { origin: 'http://localhost', pathname: '/wp-admin/network/sites.php', search: '?action=confirm&action2=archiveblog&id=2&status=public' } ) {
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

/** Mounts the confirmation (`core/sites-confirm`) with `data`. */
export async function mountConfirm( data = statusData(), record = host() ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/sites-confirm', data, page: { path: 'network/sites.php?action=confirm&action2=archiveblog&id=2', title: 'Sites' } } ) }, {
		provide: record.provide,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure' ) => Object.assign( new Error( message ), { status, code } );
