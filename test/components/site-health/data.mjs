// What wp_admin_get_site_health() and the Site Health routes answer (wp-includes/admin/site-health-page.php,
// site-health-actions.php, class-wp-rest-admin-site-health-controller.php), shaped as
// tests/phpunit/tests/admin/wpAdminSiteHealthPage.php shows them, built for the Site Health page's
// component tests, and the page mounted the way the router mounts it. A test passes what differs.
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';
import { SCREEN_ASSETS } from '../../../site/kit/LegacyHtml.js';

export { settle };

/** A core result, as wp_admin_site_health_result() gives it (kses'd, admin-relative links). */
export const coreResult = ( test, label, status, over = {} ) => ( {
	test,
	label,
	status,
	badge: { label: 'Performance', color: 'blue' },
	description: '<p>The ' + label + ' description.</p>',
	actions: '',
	core: true,
	requests: [],
	...over,
} );

/** A plugin's result, as the test gave it. */
export const pluginResult = ( test, label, status, over = {} ) => ( {
	test,
	label,
	status,
	badge: { label: 'Fixture', color: 'orange' },
	description: '<p>' + label + '</p>',
	actions: '',
	core: false,
	requests: [],
	...over,
} );

export const PHP_SESSIONS = coreResult( 'php_sessions', 'No PHP sessions detected', 'good', {
	description: '<p>PHP sessions created by a <code>session_start()</code> function call may interfere with REST API and loopback requests.</p>',
} );
export const PLUGIN_VERSION = coreResult( 'plugin_version', 'You should remove inactive plugins', 'recommended', {
	badge: { label: 'Security', color: 'blue' },
	actions: '<p><a href="plugins.php">Manage your plugins</a></p>',
} );
export const PHP_VERSION = coreResult( 'php_version', 'Your site is running a recommended version of PHP (8.3.36)', 'good', {
	actions: '<p><a href="https://wordpress.org/support/update-php/" target="_blank">Learn more about updating PHP<span class="screen-reader-text"> (opens in a new tab)</span><span aria-hidden="true" class="dashicons dashicons-external"></span></a></p>',
} );
export const HTTPS_HREF = 'site-health.php?_wpnonce=abc123&action=update_https';
export const HTTPS_STATUS = coreResult( 'https_status', 'Your website does not use HTTPS', 'critical', {
	badge: { label: 'Security', color: 'blue' },
	actions: '<p><a class="button button-primary" href="' + HTTPS_HREF.replace( '&', '&amp;' ) + '">Update your site to use HTTPS</a></p>',
	requests: [ { href: HTTPS_HREF, request: { method: 'POST', route: 'site-health/https', body: {} } } ],
} );

/** The async plans of core's tests and the fixture's, as wp_admin_site_health_async_plan() gives them. */
export const ROUTE_PLAN = { key: 'dotorg_communication', label: 'Communication with WordPress.org', run: 'route', path: 'wp-admin/v1/site-health/tests/dotorg_communication', headers: [], core: true };
export const AUTH_PLAN = { key: 'authorization_header', label: 'Authorization header', run: 'route', path: 'wp-admin/v1/site-health/tests/authorization_header', headers: { Authorization: 'Basic dXNlcjpwd2Q=' }, core: true };
export const REST_PLAN = { key: 'detached_fixture_rest', label: 'Fixture REST', run: 'rest', path: 'detached-fixture/v1/site-health?_locale=user', headers: { 'X-Detached-Fixture': '1' }, core: false };
export const DIRECT_ASYNC_PLAN = { key: 'detached_fixture_direct_async', label: 'Fixture direct async', run: 'route', path: 'wp-admin/v1/site-health/tests/detached_fixture_direct_async', headers: [], core: false };
export const AJAX_PLAN = { key: 'detached_fixture_ajax', label: 'Fixture Ajax', run: null, path: null, headers: [], core: false };

/** What wp_admin_site_health_progress() gives for counts. */
export function scored( counts ) {
	const c = { good: 0, recommended: 0, critical: 0, ...counts };
	const total = c.good + c.recommended + c.critical * 1.5;
	if ( total === 0 ) {
		return { counts: c, progress: null, label: 'loading' };
	}
	const failed = c.recommended * 0.5 + c.critical * 1.5;
	const score = Math.max( 0, Math.min( 100, 100 - Math.ceil( ( failed / total ) * 100 ) ) );
	const status = score >= 80 && c.critical === 0 ? 'good' : 'improvable';
	return { counts: c, progress: { score, status, dashOffset: ( ( 100 - score ) / 100 ) * ( Math.PI * 180 ) }, label: status };
}

/** The answer of `POST site-health/result` for counts (wp_admin_site_health_result_answer()), on a single site. */
export const resultAnswer = ( counts ) => ( { ...scored( counts ), menuCounts: { 'site-health.php': counts.critical ?? 0 } } );

/** The Status/Info tabs of the navigation. */
export const TABS = {
	classes: [ 'health-check-tabs-wrapper', 'hide-if-no-js', 'tab-count-2' ],
	inline: [
		{ slug: '', label: 'Status', path: 'site-health.php?tab', current: true },
		{ slug: 'debug', label: 'Info', path: 'site-health.php?tab=debug', current: false },
	],
	more: [],
};

/** Five tabs: three inline, two behind the ellipsis button (site_health=many). */
export const MANY_TABS = {
	classes: [ 'health-check-tabs-wrapper', 'hide-if-no-js', 'tab-count-5' ],
	inline: [
		{ slug: '', label: 'Status', path: 'site-health.php?tab', current: false },
		{ slug: 'debug', label: 'Info', path: 'site-health.php?tab=debug', current: false },
		{ slug: 'detached-fixture', label: 'Fixture', path: 'site-health.php?tab=detached-fixture', current: false },
	],
	more: [
		{ slug: 'detached-fixture-2', label: 'Fixture 2', path: 'site-health.php?tab=detached-fixture-2', current: false },
		{ slug: 'detached-fixture-3', label: 'Fixture 3', path: 'site-health.php?tab=detached-fixture-3', current: true },
	],
};

/** The Status tab's data. `over` replaces any of its keys. */
export const statusData = ( over = {} ) => ( {
	title: 'Site Health - Status',
	heading: 'Site Health',
	bodyClasses: [ 'site-health-php', 'site-health' ],
	tab: '',
	tabs: TABS,
	notice: null,
	storedProgress: { ...scored( {} ), hasResults: false },
	status: { direct: [ PHP_SESSIONS, PLUGIN_VERSION ], async: [] },
	info: null,
	tabHtml: null,
	...over,
} );

/** A plugin tab's data (`tab=detached-fixture`). */
export const pluginTabData = ( over = {} ) => statusData( {
	title: 'Site Health - Fixture',
	tab: 'detached-fixture',
	status: null,
	tabHtml: '<div class="detached-fixture-tab">Fixture tab detached-fixture</div><script>window.__detachedFixtureTab = "detached-fixture";</script>',
	...over,
} );

/** An API error as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure', data = null ) => Object.assign( new Error( message ), { status, code, data } );

export const loadContracts = () => fillContracts( [ 'site-health' ] );

/** A host that records what the page gives it: notices, speech, the router's targets, the frame's titles and menu counts. */
export function host( location = { origin: 'http://localhost', pathname: '/wp-admin/site-health.php', search: '' } ) {
	const record = { notices: [], spoken: [], followed: [], navigated: [], titles: [], menuCounts: [], assets: null };
	let release;
	record.assets = new Promise( ( resolve ) => {
		release = resolve;
	} );
	record.releaseAssets = () => release();
	record.provide = {
		notices: { add: ( notice ) => record.notices.push( notice ) },
		speak: ( message ) => record.spoken.push( message ),
		router: {
			navigate: async ( url ) => record.navigated.push( url ),
			follow: async ( answer ) => record.followed.push( answer ),
		},
		frameChannel: {
			setTitle: ( title ) => record.titles.push( title ),
			setMenuCounts: ( counts ) => record.menuCounts.push( counts ),
		},
		pageLocation: location,
		[ SCREEN_ASSETS ]: { ready: () => record.assets },
	};
	return record;
}

/** Mounts Site Health (`core/site-health`) with `data`; the screen assets are ready unless `held`. */
export async function mountSiteHealth( data = statusData(), record = host(), { held = false } = {} ) {
	if ( ! held ) {
		record.releaseAssets();
	}
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/site-health', data, page: { path: 'site-health.php', title: 'Site Health' } } ) }, {
		provide: record.provide,
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** A fake API whose answers a test gives by route; records every call with its options. */
export function fakeApi( answers = {} ) {
	const calls = [];
	const answer = async ( method, route, payload, options ) => {
		calls.push( { method, route, payload, options } );
		const given = answers[ method + ' ' + route ];
		if ( given instanceof Error ) {
			throw given;
		}
		return typeof given === 'function' ? given( payload ) : given;
	};
	return {
		calls,
		get: ( route, params, options ) => answer( 'GET', route, params, options ),
		post: ( route, body, options ) => answer( 'POST', route, body, options ),
	};
}
