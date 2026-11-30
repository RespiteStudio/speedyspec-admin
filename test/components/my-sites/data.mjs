// What wp_admin_get_my_sites() and `POST wp-admin/v1/my-sites/primary` answer
// (wp-includes/admin/my-sites-page.php, WP_REST_Admin_My_Sites_Controller), built for My Sites'
// component tests, and the page mounted the way the router mounts it. A test passes what differs.
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

export const PRIMARY = 'wp-admin/v1/my-sites/primary';

/** A site of the list. */
export const site = ( id, over = {} ) => ( {
	id,
	name: `Site ${ id }`,
	visitUrl: id === 1 ? 'http://localhost/' : `http://localhost/site-${ id }/`,
	dashboardPath: id === 1 ? '/wp-admin/' : `/sites/${ id }/wp-admin/`,
	actionsHtml: null,
	optionsHtml: null,
	...over,
} );

/** The Primary Site select of the sites 1, 2 and 3, with `selected` chosen. */
export const selectRow = ( selected = 2 ) => ( {
	kind: 'select',
	options: [ 1, 2, 3 ].map( ( id ) => ( { value: id, label: site( id ).visitUrl } ) ),
	selected,
	label: 'Primary Site',
	text: null,
} );

/** The page's data: three sites, the second the primary one. `over` replaces any of its keys. */
export const mySitesData = ( over = {} ) => ( {
	title: 'My Sites',
	bodyClasses: [ 'my-sites-php' ],
	signUp: { href: 'http://localhost/wp-signup.php', label: 'Add New Site' },
	empty: null,
	primary: selectRow(),
	sites: [ site( 1 ), site( 2 ), site( 3 ) ],
	globalHtml: null,
	allBlogsHtml: null,
	showSave: true,
	note: false,
	...over,
} );

/** The answer of `POST my-sites/primary`: "Settings saved." and the page again. */
export const savedAnswer = ( selected ) => ( {
	notices: [ { type: 'success', message: 'Settings saved.', markup: '<strong>Settings saved.</strong>' } ],
	data: mySitesData( { primary: selectRow( selected ) } ),
} );

export const loadContracts = () => fillContracts( [ 'my-sites' ] );

/** A host that records what the page gives it: notices, speech, the router's reads, the frame's titles and the `saved` answers. */
export function host() {
	const record = { notices: [], spoken: [], followed: [], refreshed: 0, titles: [], saved: [] };
	record.provide = {
		notices: { add: ( notice ) => {
			record.notices.push( notice );
			return 'n' + record.notices.length;
		} },
		speak: ( message ) => record.spoken.push( message ),
		router: {
			navigate: async () => {},
			follow: async ( answer ) => record.followed.push( answer ),
			refresh: async () => {
				record.refreshed++;
			},
		},
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		pageLocation: { origin: 'http://localhost', pathname: '/wp-admin/my-sites.php', search: '' },
	};
	return record;
}

/** Mounts My Sites (`core/my-sites`) with `data`. */
export async function mountMySites( data = mySitesData(), record = host() ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/my-sites', data, page: { path: 'my-sites.php', title: 'My Sites' }, onSaved: ( answer ) => record.saved.push( answer ) } ) }, {
		provide: record.provide,
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure', data = null ) => Object.assign( new Error( message ), { status, code, data, headers: { get: () => null } } );

/** An answer the test lets through when it wants: `{ promise, resolve, reject }`. */
export function deferred() {
	let resolve;
	let reject;
	const promise = new Promise( ( ok, fail ) => {
		resolve = ok;
		reject = fail;
	} );
	return { promise, resolve, reject };
}
