// What wp_admin_get_network_upgrade() answers (wp-includes/admin/network-upgrade.php), and the
// answers of `POST wp-admin/v1/network/upgrade`, built for Upgrade Network's component tests; and
// the page mounted the way the router mounts it. A test passes what differs. Not a test file.
import { h, shallowRef } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

export const BATCH_ROUTE = 'wp-admin/v1/network/upgrade?context=network';
export const FAILURE = 'Warning! Problem updating http://example.org/b/. Your server may not be able to connect to sites running on it. Error message: <em>Fixture: no route to host.</em>';

/** Upgrade Network as a super admin sees it, with the database up to date. */
export const upgradeData = ( over = {} ) => ( {
	context: 'network',
	refusal: null,
	title: 'Upgrade Network',
	bodyClasses: [ 'upgrade-php' ],
	needsUpdate: false,
	texts: {
		heading: 'Upgrade Network',
		updateHeading: 'Database Update Required',
		updateMessage: 'WordPress has been updated! Next and final step is to individually upgrade the sites in your network.',
		patience: 'The database update process may take a little while, so please be patient.',
	},
	pluginHtml: null,
	request: { route: 'network/upgrade?context=network' },
	labels: { upgrade: 'Upgrade Network', done: 'All done!', next: 'Next Sites' },
	...over,
} );

/** The site `id` as a batch lists it. */
export const site = ( id ) => ( { id, url: 'http://example.org/' + ( 1 === id ? '' : 's' + id + '/' ) } );

/** A batch's answer: the sites from `first` to `last`, and the next offset (null when done). */
export function batch( first, last, next ) {
	const sites = [];
	for ( let id = first; id <= last; id++ ) {
		sites.push( site( id ) );
	}
	return { sites, next, done: null === next };
}

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure', data = {} ) => Object.assign( new Error( message ), { status, code, data: { status, ...data } } );

/** The route's failed batch: 500 `network_upgrade_failed` with the failure markup and the sites requested. */
export const batchFailure = ( sites, message = FAILURE ) => apiError( message, 500, 'network_upgrade_failed', { sites } );

export const loadContracts = () => fillContracts( [ 'network-upgrade' ] );

/** A host that records what the page gives it: notices and titles. */
export function host() {
	const record = { notices: [], titles: [], spoken: [] };
	record.provide = {
		notices: { add: ( notice ) => {
			record.notices.push( notice );
			return 'n' + record.notices.length;
		} },
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		speak: ( message ) => record.spoken.push( message ),
	};
	return record;
}

/** Mounts Upgrade Network (`core/network-upgrade`) with `data`. */
export async function mountUpgrade( data = upgradeData(), record = host() ) {
	const shown = shallowRef( data );
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/network-upgrade', data: shown.value, page: { path: 'network/upgrade.php', title: 'Upgrade Network' } } ) }, {
		provide: record.provide,
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}
