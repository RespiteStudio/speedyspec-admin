// What wp_admin_get_update_core() and the updates routes answer (wp-includes/admin/update-core-page.php,
// class-wp-rest-admin-updates-controller.php), built for the WordPress Updates page's component tests,
// and the page mounted the way the router mounts it. A test passes what differs.
import { h, isRef } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

/** The running version, as the fixture site's checkout gives it. */
export const CURRENT = '7.2-RC1-65559-src';

/** A request, as the page data gives it (`{ method, path, body }`). */
export const request = ( path, body ) => ( { method: 'POST', path, body } );

/** The core update's request (`POST updates/core`). */
export const coreRequest = ( version, locale = 'en_US', reinstall = false ) => request( 'updates/core', { version, locale, reinstall } );

/** A dismissal's request (`POST updates/core/dismissal`). */
export const dismissalRequest = ( version, locale, dismissed ) => request( 'updates/core/dismissal', { version, locale, dismissed } );

/** An offer, as _wp_admin_update_core_offer() builds it. `over` replaces any of its keys. */
export const offer = ( version = '99.0', locale = 'en_US', over = {} ) => ( {
	key: version + '|' + locale,
	message: `You can update from WordPress ${ CURRENT } to <a href="https://wordpress.org/documentation/wordpress-version/version-99-0/">WordPress ${ version }</a> manually:`,
	notes: [],
	hints: [],
	buttons: [ { name: 'upgrade', label: 'Update to version ' + version, primary: true, request: coreRequest( version, locale ) } ],
	...over,
} );

/** The current version's re-install offer (`latest`). */
export const reinstallOffer = ( over = {} ) => offer( CURRENT, 'en_US', {
	message: '',
	buttons: [ { name: 'upgrade', label: 'Re-install version ' + CURRENT, primary: false, request: coreRequest( CURRENT, 'en_US', true ) } ],
	...over,
} );

/** The de_DE offer of a localized site's list, with Hide this update (or Bring back this update when hidden). */
export const localizedOffer = ( { hidden = false } = {} ) => offer( '99.0', 'de_DE', {
	message: `You can update from WordPress ${ CURRENT } to <a href="https://wordpress.org/documentation/wordpress-version/version-99-0/">WordPress 99.0&ndash;en_US</a> manually:`,
	hints: [ 'This localized version contains both the translation and various other localization fixes.' ],
	buttons: [
		...( hidden ? [] : [ { name: 'upgrade', label: 'Update to version 99.0–en_US', primary: true, request: coreRequest( '99.0', 'de_DE' ) } ] ),
		hidden
			? { name: 'undismiss', label: 'Bring back this update', primary: false, request: dismissalRequest( '99.0', 'de_DE', false ) }
			: { name: 'dismiss', label: 'Hide this update', primary: false, request: dismissalRequest( '99.0', 'de_DE', true ) },
	],
} );

/** An offer that needs a newer PHP: no buttons, the PHP link as a note. */
export const incompatibleOffer = () => offer( '99.0', 'en_US', {
	message: 'You cannot update because <a href="https://wordpress.org/documentation/wordpress-version/version-99-0/">WordPress 99.0</a> requires PHP version 99.0 or higher. You are running version 8.3.0.',
	notes: [ '<a href="https://wordpress.org/support/update-php/">Learn more about updating PHP</a>.' ],
	buttons: [],
} );

/** A development offer (`development`). */
export const developmentOffer = () => offer( CURRENT, 'en_US', {
	message: 'You can update to the latest nightly build manually:',
	buttons: [ { name: 'upgrade', label: 'Update to latest 7.2 nightly', primary: true, request: coreRequest( CURRENT ) } ],
} );

export const BACKUP_NOTICE = '<strong>Important:</strong> Before updating, please <a href="https://developer.wordpress.org/advanced-administration/security/backup/">back up your database and files</a>. For help with updates, visit the <a href="https://wordpress.org/documentation/article/updating-wordpress/">Updating WordPress</a> documentation page.';
export const MAINTENANCE = 'While your site is being updated, it will be in maintenance mode. As soon as your updates are complete, this mode will be deactivated.';
export const MINOR_STATUS = 'This site is automatically kept up to date with maintenance and security releases of WordPress only.';
export const MAJOR_STATUS = 'This site is automatically kept up to date with each new version of WordPress.';
export const VCS_STATUS = 'This site appears to be under version control. Automatic updates are disabled.';
export const ENABLE_LABEL = 'Enable automatic updates for all new versions of WordPress.';
export const DISABLE_LABEL = 'Switch to automatic updates for maintenance and security releases only.';

/** The switch, as _wp_admin_update_core_auto_updates() gives it. */
export const toggle = ( value = 'enable' ) => ( {
	id: 'core-auto-update-settings-link-' + value,
	label: 'enable' === value ? ENABLE_LABEL : DISABLE_LABEL,
	request: request( 'updates/core/auto-updates', { value } ),
} );

/** The auto-update box (_wp_admin_update_core_auto_updates()). */
export const autoUpdates = ( over = {} ) => ( { message: null, status: MINOR_STATUS, toggle: toggle( 'enable' ), afterHtml: null, ...over } );

/** The core section (wp_admin_update_core_core_section()), by default for `core_updates=upgrade`. */
export const coreSection = ( over = {} ) => ( {
	autoUpdates: autoUpdates(),
	heading: 'An updated version of WordPress is available.',
	notice: BACKUP_NOTICE,
	offers: [ offer(), reinstallOffer() ],
	hidden: [],
	hiddenLabels: { show: 'Show hidden updates', hide: 'Hide hidden updates' },
	footer: MAINTENANCE,
	...over,
} );

export const INTRO = 'Updates may take several minutes to complete. If there is no feedback after 5 minutes, or if there are errors please refer to the Help section above.';

/** The page's data (wp_admin_get_update_core()). `over` replaces any of its keys. */
export const updateCoreData = ( over = {} ) => ( {
	title: 'WordPress Updates',
	bodyClasses: [ 'update-core-php' ],
	context: 'site',
	intro: INTRO,
	notices: [],
	lastChecked: {
		currentVersion: 'Current version: ' + CURRENT,
		markup: 'Last checked on November 30, 2026 at 9:15 am UTC.',
		checkAgain: { path: 'update-core.php?force-check=1', label: 'Check again.' },
	},
	core: coreSection(),
	plugins: null,
	themes: null,
	translations: null,
	preambleHtml: null,
	labels: {},
	...over,
} );

// The plugin, theme and translation sections (wp_admin_update_core_plugins_section(),
// wp_admin_update_core_themes_section(), wp_admin_update_core_translations_section()) and the labels of
// their runs (_wp_admin_update_core_labels()).

export const E2E_FILE = 'e2e-test-plugin/e2e-test-plugin.php';
const md5ish = ( value ) => 'checkbox_' + value.replace( /[^a-z0-9]/gi, '' );

/** A plugin row. `over` replaces any of its keys. */
export const pluginRow = ( file = E2E_FILE, over = {} ) => {
	const slug = file.split( '/' )[ 0 ].replace( /\.php$/, '' );
	const name = over.name ?? 'E2E Test Plugin';
	return {
		file,
		name,
		icon: null,
		markup: 'You have version 1.0 installed. Update to 2.0.',
		details: { slug, section: 'changelog', label: 'View version 2.0 details.', ariaLabel: `View ${ name } version 2.0 details` },
		lines: [ 'Compatibility with WordPress 7.2: Yes (according to its author)' ],
		autoUpdate: false,
		checkbox: true,
		checkboxId: md5ish( file ),
		selectLabel: 'Select ' + name,
		request: request( 'plugins/update', { plugin: file, screen: 'update-core' } ),
		...over,
	};
};

/** The Plugins section; `items` null gives the empty section. */
export const pluginsSection = ( items = [ pluginRow() ], over = {} ) => ( {
	title: 'Plugins',
	count: items.length > 0 ? String( items.length ) : null,
	intro: items.length > 0 ? 'The following plugins have new versions available. Check the ones you want to update and then click &#8220;Update Plugins&#8221;.' : null,
	submit: 'Update Plugins',
	selectAll: 'Select All',
	empty: items.length > 0 ? null : 'Your plugins are all up to date.',
	autoUpdateNotice: null,
	items,
	...over,
} );

/** A theme row. */
export const themeRow = ( stylesheet = 'e2e-test-theme', over = {} ) => {
	const name = over.name ?? 'E2E Test Theme';
	return {
		stylesheet,
		name,
		screenshot: `http://localhost:8911/wp-content/themes/${ stylesheet }/screenshot.png?ver=1.0`,
		markup: 'You have version 1.0 installed. Update to 2.0.',
		lines: [],
		autoUpdate: false,
		checkbox: true,
		checkboxId: md5ish( name ),
		selectLabel: 'Select ' + name,
		// As 3h, the theme routes are under `route`.
		request: { method: 'POST', route: 'themes/update', body: { stylesheet, screen: 'update-core' } },
		...over,
	};
};

export const CHILD_NOTE = '<strong>Please Note:</strong> Any customizations you have made to theme files will be lost. Please consider using <a href="https://developer.wordpress.org/themes/advanced-topics/child-themes/">child themes</a> for modifications.';

/** The Themes section. */
export const themesSection = ( items = [ themeRow() ], over = {} ) => ( {
	title: 'Themes',
	count: items.length > 0 ? String( items.length ) : null,
	intro: items.length > 0 ? 'The following themes have new versions available. Check the ones you want to update and then click &#8220;Update Themes&#8221;.' : null,
	childNote: items.length > 0 ? CHILD_NOTE : null,
	submit: 'Update Themes',
	selectAll: 'Select All',
	empty: items.length > 0 ? null : 'Your themes are all up to date.',
	autoUpdateNotice: null,
	items,
	...over,
} );

/** A translation row, as the `translation_updates=update` mode gives them. */
export const translationRow = ( locale = 'de_DE', over = {} ) => {
	const language = { de_DE: 'Deutsch', fr_FR: 'Français' }[ locale ] ?? locale;
	const id = 'plugin|detached-admin-fixture|' + locale;
	return {
		id,
		name: 'Detached Admin Fixture',
		language,
		markup: `${ language } translation is available for version 1.0.`,
		checked: true,
		deferred: false,
		checkboxId: md5ish( id ),
		selectLabel: `Select the translation update for Detached Admin Fixture in ${ language }`,
		...over,
	};
};

export const TRANSLATIONS_INTRO = [
	'The following translation updates are available. Leave any translation updates unchecked if you want to install them later, then click &#8220;Update Translations&#8221;.',
	'Translation updates you leave unchecked will remain available until you select them.',
];

/** The Translations section. */
export const translationsSection = ( items = [ translationRow( 'de_DE' ), translationRow( 'fr_FR' ) ], over = {} ) => ( {
	title: 'Translations',
	count: items.length > 0 ? String( items.length ) : null,
	intro: items.length > 0 ? TRANSLATIONS_INTRO : [],
	submit: 'Update Translations',
	selectAll: 'Select All',
	empty: items.length > 0 ? null : 'Your translations are all up to date.',
	items,
	request: request( 'updates/translations', { screen: 'update-core' } ),
	...over,
} );

const BULK = {
	skin_upgrade_start: 'The update process is starting. This process may take a while on some hosts, so please be patient.',
	skin_update_failed_error: 'An error occurred while updating %1$s: %2$s',
	skin_update_failed: 'The update of %s failed.',
	skin_update_successful: '%s updated successfully.',
	skin_upgrade_end: 'All updates have been completed.',
	moreDetails: 'More details.',
};

/** The labels of the page, as _wp_admin_update_core_labels() gives them for an administrator. */
export const labels = () => ( {
	noneSelected: { plugins: 'Please select one or more plugins to update.', themes: 'Please select one or more themes to update.' },
	run: {
		plugins: { ...BULK, skin_before_update_header: 'Updating Plugin %1$s (%2$d/%3$d)' },
		themes: { ...BULK, skin_before_update_header: 'Updating Theme %1$s (%2$d/%3$d)' },
		translations: {
			starting_upgrade: 'Some of your translations need updating. Sit tight for a few more seconds while they are updated as well.',
			up_to_date: 'Your translations are all up to date.',
			process_failed: 'Translation update failed.',
			process_success: 'Translation updated successfully.',
			skin_before_update_header: 'Updating translations for %1$s (%2$s)&#8230;',
		},
	},
	completeActions: {
		plugins: [ { label: 'Go to Plugins page', path: 'plugins.php', url: null }, { label: 'Go to WordPress Updates page', path: 'update-core.php', url: null } ],
		themes: [ { label: 'Go to Themes page', path: 'themes.php', url: null }, { label: 'Go to WordPress Updates page', path: 'update-core.php', url: null } ],
		translations: [ { label: 'Go to WordPress Updates page', path: 'update-core.php', url: null } ],
	},
} );

/** The menu counts of an answer (_wp_admin_update_core_counts()). */
export const menuCounts = ( total = 0, plugins = 0, themes = 0 ) => ( { 'update-core.php': total, 'plugins.php': plugins, 'themes.php': themes } );

/** The answer of `plugins/update` for the `update-core` screen. */
export const pluginAnswer = ( file = E2E_FILE, over = {} ) => ( {
	plugin: file,
	slug: file.split( '/' )[ 0 ].replace( /\.php$/, '' ),
	pluginName: 'E2E Test Plugin',
	oldVersion: 'Version 1.0',
	newVersion: 'Version 2.0',
	log: [ 'Downloading update from <span class="code pre">detached-fixture://e2e-test-plugin-2.0</span>&#8230;', 'Plugin updated successfully.' ],
	section: pluginsSection( [] ),
	counts: { plugins: 0, themes: 0, wordpress: 0, translations: 0, total: 0 },
	menuCounts: menuCounts(),
	completeActions: labels().completeActions.plugins,
	...over,
} );

/** The answer of `themes/update` for the `update-core` screen. */
export const themeAnswer = ( stylesheet = 'e2e-test-theme', over = {} ) => ( {
	slug: stylesheet,
	themeName: 'E2E Test Theme',
	oldVersion: '1.0',
	newVersion: '2.0',
	log: [ 'Downloading update from <span class="code pre">detached-fixture://e2e-test-theme-2.0</span>&#8230;', 'Theme updated successfully.' ],
	section: themesSection( [] ),
	counts: { plugins: 0, themes: 0, wordpress: 0, translations: 0, total: 0 },
	menuCounts: menuCounts(),
	completeActions: labels().completeActions.themes,
	...over,
} );

/** The answer of `updates/translations` after a run. */
export const translationsAnswer = ( over = {} ) => ( {
	log: [ 'Downloading translation from <span class="code pre">detached-fixture://detached-admin-fixture-de_DE</span>&#8230;', 'Translation updated successfully.' ],
	results: [ { id: 'plugin|detached-admin-fixture|de_DE', title: 'Updating translations for Detached Admin Fixture (de_DE)&#8230;', updated: true } ],
	section: null,
	counts: { plugins: 0, themes: 0, wordpress: 0, translations: 0, total: 0 },
	menuCounts: menuCounts(),
	...over,
} );

/** The answer of a dismissal and of the switch: where classic redirects (U5). */
export const target = ( redirect = 'update-core.php' ) => ( { redirect, location: null } );

/** The answer of a core update that succeeded (core_update_answer()). */
export const successAnswer = ( over = {} ) => ( {
	version: '99.0',
	log: [ 'Downloading update from detached-fixture://core-99.0&#8230;', 'Installing the latest version&#8230;' ],
	redirect: 'about.php?updated',
	messages: [
		'WordPress updated successfully.',
		'<span class="hide-if-no-js">Welcome to WordPress 99.0. You will be redirected to the About WordPress screen. If not, click <a href="http://localhost:8911/wp-admin/about.php?updated">here</a>.</span>',
	],
	...over,
} );

export const loadContracts = () => fillContracts( [ 'update-core', 'filesystem-credentials', 'plugin-information' ] );

/** A host that records what the page gives it: notices, speech, the router's targets, the frame's titles, the leave warnings. */
export function host( location = { origin: 'http://localhost', pathname: '/wp-admin/update-core.php', search: '' } ) {
	const record = { notices: [], spoken: [], followed: [], navigated: [], refreshed: 0, titles: [], menuCounts: [], dirty: [], warnings: [], order: [] };
	record.provide = {
		notices: { add: ( notice ) => record.notices.push( notice ) },
		speak: ( message, politeness ) => record.spoken.push( politeness ? [ message, politeness ] : message ),
		router: {
			navigate: async ( url, options ) => record.navigated.push( options ? [ url, options ] : url ),
			follow: async ( answer ) => {
				record.order.push( [ 'follow', record.warnings.at( -1 ) ?? null ] );
				record.followed.push( answer );
			},
			refresh: async () => {
				record.refreshed++;
			},
		},
		frameChannel: {
			setTitle: ( title ) => record.titles.push( title ),
			setMenuCounts: ( counts ) => record.menuCounts.push( counts ),
		},
		pageState: {
			setDirty: ( value ) => record.dirty.push( value ),
			isDirty: () => record.dirty.at( -1 ) === true,
			setLeaveWarning: ( message ) => record.warnings.push( message ),
			onAddress: () => () => {},
		},
		pageLocation: location,
	};
	return record;
}

/**
 * Mounts WordPress Updates (`core/update-core`) with `data` (or a ref of it, so that a test can
 * give the mounted page new data); `provide` adds to what it injects.
 */
export async function mountUpdateCore( data = updateCoreData(), record = host(), provide = {} ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/update-core', data: isRef( data ) ? data.value : data, page: { path: 'update-core.php', title: 'WordPress Updates' } } ) }, {
		provide: { ...record.provide, ...provide },
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** The offers' list items (not the hidden ones). */
export const offerItems = ( wrapper ) => wrapper.findAll( 'ul.core-updates:not(.dismissed) > li' );

/** The core buttons as `[ name, id, class, value, disabled ]`. */
export const buttonsOf = ( found ) => found.findAll( 'form.upgrade input[type="submit"]' ).map( ( input ) => [ input.attributes( 'name' ), input.attributes( 'id' ), input.attributes( 'class' ), input.element.value, input.element.disabled ] );

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure', data = null ) => Object.assign( new Error( message ), { status, code, data } );

/** The `fs_credentials_required` error of the core update: the core form (context `core`, an h2). */
export const credentialsError = ( error = null ) => apiError( 'Filesystem credentials are required.', 400, 'fs_credentials_required', {
	status: 400,
	form: {
		context: 'core',
		needed: true,
		heading: 'Connection Information',
		headingLevel: 2,
		description: 'To perform the requested action, WordPress needs to access your web server.',
		error,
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
