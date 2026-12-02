// The upload of a package page (package-parts/upload-flow.js), as update.php's upload step runs
// it: the routes it builds itself (`plugins/upload`, `themes/upload`, `…/upload/{package}`) carry
// the page's admin context (contextRoute()), on a site as they were and with `context=network` in
// the network admin; a complete action's request is sent as WordPress gave it (its route already
// carries the context), and its answer is followed.
import { beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { useUploadFlow } from '../../../site/components/core/package-parts/upload-flow.js';

/** The flow with a recording `follow` and `failed`, and credentials asked as `values` gives them. */
function flow( { type = 'plugin', context, values = null } = {} ) {
	const record = { followed: [], failed: [], asked: [] };
	const credentials = { ask: async ( form ) => {
		record.asked.push( form );
		return values;
	} };
	const upload = useUploadFlow( {
		api,
		credentials,
		follow: async ( answer ) => record.followed.push( answer ),
		failed: ( error, what ) => record.failed.push( [ error.message, what ] ),
		type,
		...( context === undefined ? {} : { context } ),
	} );
	return { upload, record };
}

const exists = ( over = {} ) => ( { heading: 'Installing plugin from uploaded file: e2e-test-plugin-1.0.zip', log: [], result: 'exists', overwrite: { action: 'update-plugin' }, actions: [], actionsHtml: null, package: 41, ...over } );
const credentialsError = () => Object.assign( new Error( 'Filesystem credentials are required.' ), { status: 400, code: 'fs_credentials_required', data: { status: 400, package: 41, form: { heading: 'Connection Information' } } } );
const routes = () => api.calls.map( ( call ) => [ call.method, call.route ] );

beforeEach( () => {
	api.reset();
	jest.restoreAllMocks();
} );

test( 'site: the upload, the package kept, its overwrite and its cancel post the site routes', async () => {
	const { upload } = flow();
	api.respondWith( async ( method ) => ( method === 'DELETE' ? { redirect: 'plugin-install.php?tab=upload', location: null } : exists() ) );
	await upload.submitUpload( new Blob( [ 'zip' ] ) );
	expect( api.calls[ 0 ].payload.get( 'pluginzip' ) ).toBeTruthy();
	await upload.replaceUploaded( { action: 'update-plugin' } );
	await upload.cancelUploaded();
	expect( routes() ).toEqual( [
		[ 'POST', 'wp-admin/v1/plugins/upload' ],
		[ 'POST', 'wp-admin/v1/plugins/upload/41' ],
		[ 'DELETE', 'wp-admin/v1/plugins/upload/41' ],
	] );
} );

test( 'network: the plugin upload, its package, the credentials retry and the cancel carry context=network', async () => {
	const { upload, record } = flow( { context: 'network', values: { connection_type: 'ftp' } } );
	let first = true;
	api.respondWith( async ( method, route ) => {
		if ( method === 'DELETE' ) {
			return { redirect: 'network/plugin-install.php?tab=upload', location: null };
		}
		if ( route === 'wp-admin/v1/plugins/upload?context=network' && first ) {
			first = false;
			throw credentialsError();
		}
		return exists();
	} );
	await upload.submitUpload( new Blob( [ 'zip' ] ) );
	expect( record.asked ).toEqual( [ { heading: 'Connection Information' } ] );
	await upload.replaceUploaded( { action: 'update-plugin' } );
	await upload.cancelUploaded();
	expect( routes() ).toEqual( [
		[ 'POST', 'wp-admin/v1/plugins/upload?context=network' ],
		[ 'POST', 'wp-admin/v1/plugins/upload/41?context=network' ],
		[ 'POST', 'wp-admin/v1/plugins/upload/41?context=network' ],
		[ 'DELETE', 'wp-admin/v1/plugins/upload/41?context=network' ],
	] );
	expect( api.calls[ 1 ].payload ).toEqual( { overwrite: '', credentials: { connection_type: 'ftp' } } );
	expect( record.followed ).toEqual( [ { redirect: 'network/plugin-install.php?tab=upload', location: null } ] );
} );

test( 'network: Network Activate from the complete actions posts its request as given and follows the answer to the network Plugins list', async () => {
	const { upload, record } = flow( { context: 'network' } );
	const answer = { redirect: 'network/plugins.php?activate=true', location: null };
	api.respondWith( async () => answer );
	await upload.activateUploaded( { key: 'network_activate', label: 'Network Activate', path: null, request: { method: 'POST', route: 'plugins/activate?context=network', body: { plugin: 'e2e-test-plugin/e2e-test-plugin.php', screen: 'plugins' } } } );
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/plugins/activate?context=network', payload: { plugin: 'e2e-test-plugin/e2e-test-plugin.php', screen: 'plugins' } } ] );
	expect( record.followed ).toEqual( [ answer ] );
} );

test( 'network: the theme upload posts themes/upload with context=network, and Network Enable posts the status request and follows it', async () => {
	const { upload, record } = flow( { type: 'theme', context: 'network' } );
	const answer = { redirect: 'network/themes.php?enabled=1', location: null };
	api.respondWith( async ( method, route ) => ( route.startsWith( 'wp-admin/v1/network/themes/status' ) ? answer : exists( { package: null, result: 'installed' } ) ) );
	await upload.submitUpload( new Blob( [ 'zip' ] ) );
	expect( api.calls[ 0 ].payload.get( 'themezip' ) ).toBeTruthy();
	await upload.activateUploaded( { key: 'network_enable', label: 'Network Enable', path: null, request: { method: 'POST', route: 'network/themes/status?context=network', body: { stylesheet: 'e2e-test-theme', action: 'enable' } } } );
	expect( routes() ).toEqual( [
		[ 'POST', 'wp-admin/v1/themes/upload?context=network' ],
		[ 'POST', 'wp-admin/v1/network/themes/status?context=network' ],
	] );
	expect( api.calls[ 1 ].payload ).toEqual( { stylesheet: 'e2e-test-theme', action: 'enable' } );
	expect( record.followed ).toEqual( [ answer ] );
} );

test( 'network: a failed Network Activate says its error and follows nothing', async () => {
	const { upload, record } = flow( { context: 'network' } );
	api.respondWith( async () => {
		throw Object.assign( new Error( 'Fixture activate failure.' ), { status: 500, code: 'fixture_failure', data: null } );
	} );
	await upload.activateUploaded( { key: 'network_activate', request: { method: 'POST', route: 'plugins/activate?context=network', body: { plugin: 'x/x.php', screen: 'plugins' } } } );
	expect( record.failed ).toEqual( [ [ 'Fixture activate failure.', 'Could not activate the plugin:' ] ] );
	expect( record.followed ).toEqual( [] );
} );
