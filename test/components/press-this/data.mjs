// What wp_admin_get_press_this() and the Press This screen's part of the plugin routes answer
// (wp-includes/admin/press-this-page.php: wp_admin_get_press_this(), _wp_admin_press_this_answer()),
// built for the Press This page's component tests, and the page mounted the way the router mounts
// it. A test passes what differs.
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

export const PLUGIN_FILE = 'press-this/press-this-plugin.php';
export const REQUIRED = 'The Press This plugin is required.';
export const UNAVAILABLE = 'Press This is not available. Please contact your site administrator.';

/** Activate Press This: the plugin is installed, not active. */
export const activateAction = () => ( {
	kind: 'activate',
	label: 'Activate Press This',
	request: { method: 'POST', route: 'plugins/activate', body: { plugin: PLUGIN_FILE, from: 'press-this', screen: 'plugins' } },
} );

/** Install Now: the plugin is not installed, on the main site. */
export const installAction = () => ( {
	kind: 'install',
	label: 'Install Now',
	request: { method: 'POST', route: 'plugins/install', body: { slug: 'press-this', screen: 'press-this' } },
} );

/** The main site's sentence, on a subsite. */
export const textAction = ( markup = 'Press This is not installed. Please install Press This from <a href="http://localhost/wp-admin/press-this.php">the main site</a>.' ) => ( { kind: 'text', markup } );

/** The page's data. `over` replaces any of its keys. */
export const pressThisData = ( over = {} ) => ( {
	title: 'Installation Required',
	bodyClasses: [ 'press-this-php' ],
	message: REQUIRED,
	action: installAction(),
	...over,
} );

/** The answer of `POST plugins/install` with the `press-this` screen's part. */
export const installAnswer = ( over = {} ) => ( {
	slug: 'press-this',
	pluginName: 'Press This',
	plugin: PLUGIN_FILE,
	activate: { allowed: true, reason: null },
	action: activateAction(),
	...over,
} );

/** The answer of `POST plugins/activate` from Press This: the screen again. */
export const activateAnswer = () => ( { redirect: 'press-this.php', location: null } );

export const loadContracts = () => fillContracts( [ 'press-this', 'filesystem-credentials' ] );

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
		pageLocation: { origin: 'http://localhost', pathname: '/wp-admin/press-this.php', search: '' },
	};
	return record;
}

/** Mounts Press This (`core/press-this`) with `data`. */
export async function mountPressThis( data = pressThisData(), record = host() ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/press-this', data, page: { path: 'press-this.php', title: 'Installation Required' } } ) }, {
		provide: record.provide,
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** The prompt's paragraph. */
export const prompt = ( wrapper ) => wrapper.find( '.wp-admin-press-this > p' );

/** The prompt's action link. */
export const actionLink = ( wrapper ) => prompt( wrapper ).find( 'a' );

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
