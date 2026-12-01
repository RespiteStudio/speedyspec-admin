// What wp_admin_get_import() and the Import screen's part of the plugin routes answer
// (wp-includes/admin/import-page.php: wp_admin_importer_row(), _wp_admin_import_answer()), built
// for the Import page's component tests, and the page mounted the way the router mounts it. A test
// passes what differs.
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

export const IMPORTER_FILE = 'detached-importer/detached-importer.php';

/** A registered importer's row: Run Importer links to its screen. */
export const runRow = ( id = 'detached-fixture', name = 'Fixture Importer', description = 'Fixture importer' ) => ( {
	id,
	name,
	description,
	action: { kind: 'run', label: 'Run Importer', ariaLabel: 'Run ' + name, path: 'admin.php?import=' + id },
	details: null,
} );

/** A popular importer's row, its plugin installed but inactive: Run Importer activates it. */
export const activateRow = ( id = 'detached', name = 'Detached', file = IMPORTER_FILE ) => ( {
	id,
	name,
	description: 'Import posts from the fixture.',
	action: {
		kind: 'activate',
		label: 'Run Importer',
		ariaLabel: 'Run ' + name,
		request: { method: 'POST', route: 'plugins/activate', body: { plugin: file, from: 'import', screen: 'plugins' } },
	},
	details: null,
} );

/** A popular importer's row, not installed, on the main site: Install Now and Details. */
export const installRow = ( id = 'detached', name = 'Detached', slug = 'detached-importer', description = 'Import posts from the fixture.' ) => ( {
	id,
	name,
	description,
	action: {
		kind: 'install',
		label: 'Install Now',
		ariaLabel: 'Install ' + name + ' now',
		slug,
		request: { method: 'POST', route: 'plugins/install', body: { slug, screen: 'import' } },
	},
	details: { slug, ariaLabel: 'More information about ' + name },
} );

/** A popular importer's row on a subsite: the main site's sentence. */
export const textRow = ( id = 'detached', name = 'Detached' ) => ( {
	id,
	name,
	description: 'Import posts from the fixture.',
	action: {
		kind: 'text',
		label: 'This importer is not installed. Please install importers from the main site.',
		ariaLabel: null,
		markup: 'This importer is not installed. Please install importers from <a href="http://localhost/wp-admin/import.php">the main site</a>.',
	},
	details: null,
} );

/** The seven importers classic lists when the importers API cannot be read (wp_get_popular_importers()), by name. */
export const BUILT_IN = [
	[ 'blogger', 'Blogger', 'blogger-importer', 'Import posts, comments, and users from a Blogger blog.' ],
	[ 'wpcat2tag', 'Categories and Tags Converter', 'wpcat2tag-importer', 'Convert existing categories to tags or tags to categories, selectively.' ],
	[ 'livejournal', 'LiveJournal', 'livejournal-importer', 'Import posts from LiveJournal using their API.' ],
	[ 'mt', 'Movable Type and TypePad', 'movabletype-importer', 'Import posts and comments from a Movable Type or TypePad blog.' ],
	[ 'rss', 'RSS', 'rss-importer', 'Import posts from an RSS feed.' ],
	[ 'tumblr', 'Tumblr', 'tumblr-importer', 'Import posts &amp; media from Tumblr using their API.' ],
	[ 'wordpress', 'WordPress', 'wordpress-importer', 'Import posts, pages, comments, custom fields, categories, and tags from a WordPress export file.' ],
].map( ( [ id, name, slug, description ] ) => installRow( id, name, slug, description ) );

export const DIRECTORY = 'If the importer you need is not listed, <a href="plugin-install.php?tab=search&amp;type=tag&amp;s=importer">search the plugin directory</a> to see if an importer is available.';

/** The page's data, as importers_api=canned and tools_hooks give it. `over` replaces any of its keys. */
export const importData = ( over = {} ) => ( {
	title: 'Import',
	bodyClasses: [ 'import-php' ],
	invalid: null,
	importers: [
		installRow(),
		runRow(),
		installRow( 'mt', 'Movable Type and TypePad', 'movabletype-importer', 'Import posts and comments from a Movable Type or TypePad blog.' ),
		installRow( 'wordpress', 'WordPress', 'wordpress-importer', 'Import posts, pages, comments, custom fields, categories, and tags from a WordPress export file.' ),
	],
	none: null,
	directoryLink: { markup: DIRECTORY },
	filtersHtml: null,
	...over,
} );

/** The answer of `POST plugins/install` with the `import` screen's part. */
export const installAnswer = ( over = {} ) => ( {
	slug: 'detached-importer',
	pluginName: 'Detached Importer',
	plugin: IMPORTER_FILE,
	activate: { allowed: true, reason: null },
	importer: {
		slug: 'detached-importer',
		action: {
			kind: 'activate',
			label: 'Run Importer',
			ariaLabel: 'Run Detached Importer',
			request: { method: 'POST', route: 'plugins/activate', body: { plugin: IMPORTER_FILE, from: 'import', screen: 'plugins' } },
		},
	},
	...over,
} );

/** The answer of `POST plugins/activate` from Import: the importer's screen. */
export const activateAnswer = () => ( { redirect: 'import.php?import=detached', location: null } );

export const loadContracts = () => fillContracts( [ 'import', 'filesystem-credentials', 'plugin-information' ] );

/** A host that records what the page gives it: notices, speech, the router's targets and the frame's titles. */
export function host() {
	const record = { notices: [], spoken: [], followed: [], navigated: [], titles: [] };
	record.provide = {
		notices: { add: ( notice ) => record.notices.push( notice ) },
		speak: ( message, politeness ) => record.spoken.push( politeness ? [ message, politeness ] : message ),
		router: {
			navigate: async ( url, options ) => record.navigated.push( options ? [ url, options ] : url ),
			follow: async ( answer ) => record.followed.push( answer ),
			refresh: async () => {},
		},
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		pageLocation: { origin: 'http://localhost', pathname: '/wp-admin/import.php', search: '' },
	};
	return record;
}

/** Mounts Import (`core/import`) with `data`. */
export async function mountImport( data = importData(), record = host() ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/import', data, page: { path: 'import.php', title: 'Import' } } ) }, {
		provide: record.provide,
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** The row of an importer ID (its position in the data). */
export const rowAt = ( wrapper, index ) => wrapper.findAll( 'table.widefat.importers tr.importer-item' )[ index ];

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

/** Stubs window.jQuery, recording each document trigger as `[ name, detail ]`. */
export function stubJQuery() {
	const triggers = [];
	window.jQuery = ( target ) => ( {
		trigger: ( name, detail ) => {
			if ( target === document ) {
				triggers.push( [ name, detail ] );
			}
		},
	} );
	return triggers;
}
