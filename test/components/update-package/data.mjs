// What wp_admin_get_update_action() and the routes its jobs name answer
// (wp-includes/admin/update-actions-page.php), built for the update.php actions' component tests,
// and the page mounted the way the router mounts it. A test passes what differs.
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';
import { E2E_FILE, apiError, credentialsError, host, labels as updateCoreLabels, pluginAnswer, themeAnswer } from '../update-core/data.mjs';

export { E2E_FILE, apiError, credentialsError, host, pluginAnswer, settle, themeAnswer };

export const EXPIRED = 'The link you followed has expired.';
export const START = 'The update process is starting. This process may take a while on some hosts, so please be patient.';
export const END = 'All updates have been completed.';
export const LEAVE = 'Updates may not complete if you navigate away from this page.';

/** A job of the page data. */
export const job = ( key, name, path, body, over = {} ) => ( { key, name, request: { method: 'POST', path, body }, ...over } );

/** A plugin update job (`plugins/update`, screen `update-core`). */
export const pluginJob = ( file = E2E_FILE, name = 'E2E Test Plugin' ) => job( file, name, 'plugins/update', { plugin: file, screen: 'update-core' }, { slug: file.split( '/' )[ 0 ].replace( /\.php$/, '' ) } );

/** A theme update job (`themes/update`, screen `update-core`). */
export const themeJob = ( stylesheet = 'e2e-test-theme', name = 'E2E Test Theme' ) => job( stylesheet, name, 'themes/update', { stylesheet, screen: 'update-core' } );

/** A link of the complete actions. */
export const link = ( key, label, path ) => ( { key, label, path, url: null } );

const BASE = {
	bodyClasses: [ 'update-php' ],
	confirmed: true,
	expired: null,
	refusal: null,
	labels: { run: {}, install: {}, reactivate: {} },
	completeActions: [],
	failedActions: [],
	autoStart: true,
};

/** The page data of an action. `over` replaces any of its keys. */
export const actionData = ( action, kind, view, title, jobs, over = {} ) => ( { ...BASE, title, heading: { title }, action, kind, view, jobs, ...over } );

/** `update-selected` with the bulk skin's labels and complete actions. */
export const bulkPluginsData = ( jobs = [ pluginJob() ], over = {} ) => actionData( 'update-selected', 'plugin', 'bulk', 'Update Plugins', jobs, {
	labels: { ...BASE.labels, run: updateCoreLabels().run.plugins },
	completeActions: updateCoreLabels().completeActions.plugins,
	failedActions: updateCoreLabels().completeActions.plugins,
	...over,
} );

/** `update-selected-themes`. */
export const bulkThemesData = ( jobs = [ themeJob() ], over = {} ) => actionData( 'update-selected-themes', 'theme', 'bulk', 'Update Themes', jobs, {
	labels: { ...BASE.labels, run: updateCoreLabels().run.themes },
	completeActions: updateCoreLabels().completeActions.themes,
	failedActions: updateCoreLabels().completeActions.themes,
	...over,
} );

/** `upgrade-plugin`: the single skin's actions. */
export const upgradePluginData = ( over = {} ) => actionData( 'upgrade-plugin', 'plugin', 'single', 'Update Plugin', [ pluginJob() ], {
	completeActions: [ link( 'activate_plugin', 'Activate Plugin', 'plugins.php?action=activate&plugin=e2e-test-plugin%2Fe2e-test-plugin.php&_wpnonce=abc' ), link( 'plugins_page', 'Go to Plugins page', 'plugins.php' ) ],
	failedActions: [ link( 'plugins_page', 'Go to Plugins page', 'plugins.php' ) ],
	...over,
} );

/** `activate-plugin`. */
export const reactivateData = ( over = {} ) => actionData( 'activate-plugin', 'plugin', 'reactivate', 'Plugin Reactivation', [ job( E2E_FILE, 'E2E Test Plugin', 'plugins/reactivate', { plugin: E2E_FILE, nonce: 'abc' } ) ], {
	labels: { ...BASE.labels, reactivate: { success: 'Plugin reactivated successfully.', failure: 'Plugin failed to reactivate due to a fatal error.', frameTitle: 'Plugin Reactivation' } },
	...over,
} );

/** `install-plugin`. */
export const installPluginData = ( over = {} ) => actionData( 'install-plugin', 'plugin', 'install', 'Installing Plugin: E2E Test Plugin 1.0', [ job( 'e2e-test-plugin', 'E2E Test Plugin', 'plugins/install', { slug: 'e2e-test-plugin', screen: 'plugin-install' } ) ], {
	labels: { ...BASE.labels, install: { success: 'Plugin installed successfully.', activate: { key: 'activate_plugin', label: 'Activate Plugin', request: { method: 'POST', path: 'plugins/activate', body: { screen: 'plugins' } } } } },
	completeActions: [ link( 'plugins_page', 'Go to Plugin Installer', 'plugin-install.php' ) ],
	failedActions: [ link( 'plugins_page', 'Go to Plugin Installer', 'plugin-install.php' ) ],
	...over,
} );

/** `install-plugin` in the network admin: Network Activate with no request (the answer's `networkPath` opens). */
export const installPluginNetworkData = ( over = {} ) => installPluginData( {
	labels: { ...BASE.labels, install: { success: 'Plugin installed successfully.', activate: { key: 'network_activate', label: 'Network Activate', request: null } } },
	...over,
} );

/** `install-theme` in the network admin: Network Enable only. */
export const installThemeNetworkData = ( over = {} ) => installThemeData( {
	labels: { ...BASE.labels, install: { success: 'Theme installed successfully.', networkEnable: { label: 'Network Enable', path: 'network/themes.php?action=enable&theme=e2e-test-theme&_wpnonce=abc' } } },
	...over,
} );

/** `install-theme`. */
export const installThemeData = ( over = {} ) => actionData( 'install-theme', 'theme', 'install', 'Installing Theme: E2E Test Theme 1.0', [ job( 'e2e-test-theme', 'E2E Test Theme', 'themes/install', { slug: 'e2e-test-theme', screen: 'theme-install' } ) ], {
	labels: { ...BASE.labels, install: { success: 'Theme installed successfully.', activate: { label: 'Activate' }, preview: { label: 'Live Preview' } } },
	completeActions: [ link( 'themes_page', 'Go to Theme Installer', 'theme-install.php' ) ],
	failedActions: [ link( 'themes_page', 'Go to Theme Installer', 'theme-install.php' ) ],
	...over,
} );

/** `upload-plugin` on package 42. */
export const uploadPluginData = ( overwrite = 'update-plugin', over = {} ) => actionData( 'upload-plugin', 'plugin', 'upload', 'Installing plugin from uploaded file: e2e-test-plugin-1.0.zip', [ job( '42', 'e2e-test-plugin-1.0.zip', 'plugins/upload/42', { overwrite } ) ], over );

/** The answer of `plugins/upload/{package}` after an install (wp_admin_install_uploaded_plugin()). */
export const uploadAnswer = ( over = {} ) => ( {
	heading: 'Installing plugin from uploaded file: e2e-test-plugin-1.0.zip',
	log: [ 'Unpacking the package&#8230;', 'Installing the plugin&#8230;', 'Plugin updated successfully.' ],
	result: 'installed',
	overwrite: null,
	actions: [ { key: 'plugins_page', label: 'Go to Plugin Installer', path: 'plugin-install.php', request: null } ],
	actionsHtml: null,
	package: 42,
	...over,
} );

/** `upload-theme` on package 7. */
export const uploadThemeData = ( overwrite = 'update-theme', over = {} ) => actionData( 'upload-theme', 'theme', 'upload', 'Installing theme from uploaded file: e2e-test-theme.zip', [ job( '7', 'e2e-test-theme.zip', 'themes/upload/7', { overwrite } ) ], over );

/** The answer of `themes/upload/{package}` after an install: Live Preview, Activate and Go to Themes page. */
export const uploadThemeAnswer = ( over = {} ) => ( {
	heading: 'Installing theme from uploaded file: e2e-test-theme.zip',
	log: [ 'Unpacking the package&#8230;', 'Installing the theme&#8230;', 'Theme installed successfully.' ],
	result: 'installed',
	overwrite: null,
	actions: [
		{ key: 'preview', label: 'Live Preview', path: 'customize.php?theme=e2e-test-theme', request: null },
		{ key: 'activate', label: 'Activate', path: null, request: { method: 'POST', route: 'themes/activate', body: { stylesheet: 'e2e-test-theme' } } },
		{ key: 'themes_page', label: 'Go to Themes page', path: 'themes.php', request: null },
	],
	actionsHtml: null,
	package: 7,
	...over,
} );

export const loadContracts = () => fillContracts( [ 'update-package', 'filesystem-credentials' ] );

/** Mounts core/update-package with `data`, as the router does. */
export async function mountUpdatePackage( data, record = host( { origin: 'http://localhost', pathname: '/wp-admin/update.php', search: '' } ), provide = {} ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/update-package', data, page: { path: 'update.php?action=' + data.action, title: data.title } } ) }, {
		provide: { ...record.provide, ...provide },
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** The text of each heading and paragraph of `found`, whitespace collapsed. */
export const lines = ( found ) => found.findAll( 'h2, p' ).map( ( el ) => el.text().replace( /\s+/g, ' ' ).trim() );
