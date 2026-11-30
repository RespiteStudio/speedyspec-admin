// The Status tab's runner (site-health/runner.js), as site-health.js runs the tests: the direct
// results first, in order; then, once the screen assets are ready, each asynchronous test in turn
// by its plan (the test route, a plugin's REST route with its headers, or classic's failure issue),
// each async result and failure issue through the JS `site_status_test_result` filter; the menu
// bubble after each counted issue; then the counts posted, and the answer's score shown and spoken.
import { afterEach, expect, jest, test } from '@jest/globals';
import { useStatusRunner } from '../../../site/components/core/site-health/runner.js';
import { AJAX_PLAN, AUTH_PLAN, DIRECT_ASYNC_PLAN, PHP_SESSIONS, PLUGIN_VERSION, REST_PLAN, ROUTE_PLAN, apiError, coreResult, fakeApi, pluginResult, resultAnswer, scored, statusData } from './data.mjs';

const RESULT = 'POST wp-admin/v1/site-health/result';

afterEach( () => {
	delete globalThis.wp;
	jest.restoreAllMocks();
} );

/** A runner with recording collaborators. */
function runner( data, answers = {}, { assetsReady } = {} ) {
	const api = fakeApi( { [ RESULT ]: ( body ) => resultAnswer( body.counts ), ...answers } );
	const record = { menuCounts: [], spoken: [], said: [] };
	const run = useStatusRunner( {
		api,
		data,
		frameChannel: { setMenuCounts: ( counts ) => record.menuCounts.push( counts ) },
		speak: ( message ) => record.spoken.push( message ),
		say: ( message ) => record.said.push( message ),
		assetsReady: assetsReady ?? ( () => Promise.resolve() ),
	} );
	return { api, record, run };
}

const tests = ( run, status ) => run.status.value.lists[ status ].map( ( issue ) => issue.test );

test( 'run kinds: direct results in order, then each async test by its plan, the result route\'s and the REST route\'s with their headers', async () => {
	const data = statusData( { status: { direct: [ PLUGIN_VERSION, PHP_SESSIONS ], async: [ ROUTE_PLAN, AUTH_PLAN, REST_PLAN, DIRECT_ASYNC_PLAN, AJAX_PLAN ] } } );
	const { api, run } = runner( data, {
		'GET wp-admin/v1/site-health/tests/dotorg_communication': coreResult( 'dotorg_communication', 'Can communicate with WordPress.org', 'good' ),
		'GET wp-admin/v1/site-health/tests/authorization_header': coreResult( 'authorization_header', 'The Authorization header is working as expected', 'good' ),
		// A plugin's REST route answers the test's own result: no `core`, no `requests`.
		'GET detached-fixture/v1/site-health?_locale=user': { test: 'detached_fixture_rest', label: 'Fixture REST', status: 'good', badge: { label: 'Fixture', color: 'green' }, description: '<p>Header arrived</p>', actions: '' },
		'GET wp-admin/v1/site-health/tests/detached_fixture_direct_async': pluginResult( 'detached_fixture_direct_async', 'Fixture direct async', 'good' ),
	} );
	await run.start();

	expect( api.calls.map( ( call ) => [ call.method, call.route, call.options?.headers ?? null ] ) ).toEqual( [
		[ 'GET', 'wp-admin/v1/site-health/tests/dotorg_communication', [] ],
		[ 'GET', 'wp-admin/v1/site-health/tests/authorization_header', { Authorization: 'Basic dXNlcjpwd2Q=' } ],
		[ 'GET', 'detached-fixture/v1/site-health?_locale=user', { 'X-Detached-Fixture': '1' } ],
		[ 'GET', 'wp-admin/v1/site-health/tests/detached_fixture_direct_async', [] ],
		[ 'POST', 'wp-admin/v1/site-health/result', null ],
	] );
	expect( [ tests( run, 'good' ), tests( run, 'recommended' ) ] ).toEqual( [
		[ 'php_sessions', 'dotorg_communication', 'authorization_header', 'detached_fixture_rest', 'detached_fixture_direct_async' ],
		// The Ajax-only test (R1) is classic's failure issue, named as appendIssue() names it.
		[ 'plugin_version', 'recommended2' ],
	] );
	const unavailable = run.status.value.lists.recommended[ 1 ];
	expect( [ unavailable.label, unavailable.badge, unavailable.description, unavailable.core ] ).toEqual( [ 'A test is unavailable', { color: 'red', label: 'Unavailable' }, '<p></p><p>No details available</p>', true ] );
	// The REST route's result is the plugin's: shown as LegacyHtml, no request.
	const rest = run.status.value.lists.good[ 3 ];
	expect( [ rest.core, rest.requests ] ).toEqual( [ false, [] ] );
	expect( api.calls.at( -1 ).payload ).toEqual( { counts: { good: 5, recommended: 2, critical: 0 } } );
} );

test( 'run kinds: the async tests wait for the screen assets (the plugins\' wp.hooks); the direct results do not', async () => {
	let release;
	const ready = new Promise( ( resolve ) => {
		release = resolve;
	} );
	const { api, run } = runner( statusData( { status: { direct: [ PHP_SESSIONS ], async: [ ROUTE_PLAN ] } } ), {
		'GET wp-admin/v1/site-health/tests/dotorg_communication': coreResult( 'dotorg_communication', 'Can communicate', 'good' ),
	}, { assetsReady: () => ready } );
	const done = run.start();
	await Promise.resolve();
	expect( [ tests( run, 'good' ), api.calls.length, run.finished.value ] ).toEqual( [ [ 'php_sessions' ], 0, false ] );
	release();
	await done;
	expect( [ tests( run, 'good' ), api.calls.length, run.finished.value ] ).toEqual( [ [ 'php_sessions', 'dotorg_communication' ], 2, true ] );
} );

test( 'JS filter: each async result and each failure issue goes through site_status_test_result, the direct results do not', async () => {
	const seen = [];
	globalThis.wp = { hooks: { applyFilters: ( name, issue ) => {
		seen.push( [ name, issue.label ] );
		return issue.test === 'detached_fixture_rest' ? { ...issue, label: issue.label + ' (filtered)' } : issue;
	} } };
	const { run } = runner( statusData( { status: { direct: [ PHP_SESSIONS ], async: [ REST_PLAN, AJAX_PLAN ] } } ), {
		'GET detached-fixture/v1/site-health?_locale=user': pluginResult( 'detached_fixture_rest', 'Fixture REST', 'good' ),
	} );
	await run.start();
	expect( seen ).toEqual( [ [ 'site_status_test_result', 'Fixture REST' ], [ 'site_status_test_result', 'A test is unavailable' ] ] );
	expect( run.status.value.lists.good.map( ( issue ) => issue.label ) ).toEqual( [ 'No PHP sessions detected', 'Fixture REST (filtered)' ] );
} );

test( 'JS filter: a filter cannot make a core result run its markup, and an answer that is not an issue is dropped', async () => {
	globalThis.wp = { hooks: { applyFilters: ( name, issue ) => ( issue.test === 'dotorg_communication' ? { ...issue, core: false, description: '<script>window.__ran=1</script>' } : 'nothing' ) } };
	const { run } = runner( statusData( { status: { direct: [], async: [ ROUTE_PLAN, REST_PLAN ] } } ), {
		'GET wp-admin/v1/site-health/tests/dotorg_communication': coreResult( 'dotorg_communication', 'Can communicate', 'good' ),
		'GET detached-fixture/v1/site-health?_locale=user': pluginResult( 'detached_fixture_rest', 'Fixture REST', 'good' ),
	} );
	await run.start();
	expect( run.status.value.lists.good.map( ( issue ) => [ issue.test, issue.core ] ) ).toEqual( [ [ 'dotorg_communication', true ] ] );
} );

test( 'without wp.hooks (no plugin enqueued it) the results are shown as they came', async () => {
	const { run } = runner( statusData( { status: { direct: [], async: [ REST_PLAN ] } } ), {
		'GET detached-fixture/v1/site-health?_locale=user': pluginResult( 'detached_fixture_rest', 'Fixture REST', 'good' ),
	} );
	await run.start();
	expect( run.status.value.lists.good.map( ( issue ) => issue.label ) ).toEqual( [ 'Fixture REST' ] );
} );

test( 'an invalid result is neither shown nor counted, as validateIssueData() drops it', async () => {
	const { api, run } = runner( statusData( { status: { direct: [ { label: 'No test', status: 'good', description: '' }, PHP_SESSIONS ], async: [ ROUTE_PLAN ] } } ), {
		'GET wp-admin/v1/site-health/tests/dotorg_communication': { test: 'dotorg_communication', status: 'good' },
	} );
	await run.start();
	expect( [ tests( run, 'good' ), api.calls.at( -1 ).payload ] ).toEqual( [ [ 'php_sessions' ], { counts: { good: 1, recommended: 0, critical: 0 } } ] );
} );

test( 'the menu bubble: after each counted issue, the critical count; then the answer\'s menuCounts', async () => {
	const { record, run } = runner( statusData( { status: { direct: [ coreResult( 'a', 'A', 'critical' ), PHP_SESSIONS, coreResult( 'b', 'B', 'critical' ) ], async: [] } } ) );
	await run.start();
	expect( record.menuCounts ).toEqual( [ { 'site-health.php': 1 }, { 'site-health.php': 1 }, { 'site-health.php': 2 }, { 'site-health.php': 2 } ] );
} );

test( 'result posted, progress shown: the counts posted once every test answered; the answer\'s ring, label and speech', async () => {
	const { api, record, run } = runner( statusData( { status: { direct: [ PHP_SESSIONS, PLUGIN_VERSION ], async: [] } } ) );
	expect( [ run.progress.value, run.label.value, run.finished.value ] ).toEqual( [ null, 'loading', false ] );
	await run.start();
	expect( api.calls ).toHaveLength( 1 );
	expect( [ run.progress.value, run.label.value, run.finished.value, run.allClear.value ] ).toEqual( [ scored( { good: 1, recommended: 1 } ).progress, 'improvable', true, false ] );
	expect( record.spoken ).toEqual( [ 'All site health tests have finished running. There are items that should be addressed.' ] );
} );

test( 'result posted, progress shown: a good score is spoken as good', async () => {
	const { record, run } = runner( statusData( { status: { direct: [ PHP_SESSIONS, coreResult( 'a', 'A', 'good' ), coreResult( 'b', 'B', 'good' ), coreResult( 'c', 'C', 'good' ), PLUGIN_VERSION ], async: [] } } ) );
	await run.start();
	expect( [ run.progress.value.status, run.label.value, record.spoken ] ).toEqual( [ 'good', 'good', [ 'All site health tests have finished running. Your site is looking good.' ] ] );
} );

test( 'all clear: a score of 100 is all clear', async () => {
	const { run } = runner( statusData( { status: { direct: [ PHP_SESSIONS ], async: [] } } ) );
	await run.start();
	expect( [ run.progress.value.score, run.allClear.value ] ).toEqual( [ 100, true ] );
} );

test( 'with no test at all, the stored score is shown without posting', async () => {
	const stored = { ...scored( { good: 3, critical: 1 } ), hasResults: true };
	const { api, record, run } = runner( statusData( { storedProgress: stored, status: { direct: [], async: [] } } ) );
	await run.start();
	expect( [ api.calls.length, run.progress.value, run.label.value, run.finished.value ] ).toEqual( [ 0, stored.progress, 'improvable', true ] );
	expect( record.spoken ).toEqual( [ 'All site health tests have finished running. There are items that should be addressed.' ] );
} );

test( 'with no test and no stored counts, the ring hides and stays loading, nothing spoken', async () => {
	const { api, record, run } = runner( statusData( { status: { direct: [], async: [] } } ) );
	await run.start();
	expect( [ api.calls.length, run.progress.value, run.label.value, run.finished.value, record.spoken ] ).toEqual( [ 0, null, 'loading', true, [] ] );
} );

test( 'a failed answer: a failed test is "A test is unavailable" with its message; the run goes on', async () => {
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	const { run } = runner( statusData( { status: { direct: [], async: [ ROUTE_PLAN, REST_PLAN ] } } ), {
		'GET wp-admin/v1/site-health/tests/dotorg_communication': apiError( 'Fixture failure.' ),
		'GET detached-fixture/v1/site-health?_locale=user': apiError( '' ),
	} );
	await run.start();
	expect( run.status.value.lists.recommended.map( ( issue ) => [ issue.test, issue.label, issue.description ] ) ).toEqual( [
		[ 'recommended1', 'A test is unavailable', '<p>wp-admin/v1/site-health/tests/dotorg_communication</p><p>Fixture failure.</p>' ],
		[ 'recommended2', 'A test is unavailable', '<p>detached-fixture/v1/site-health?_locale=user</p><p>No details available</p>' ],
	] );
	expect( run.finished.value ).toBe( true );
} );

test( 'a failed answer: a refused result post says its message in a notice and keeps the loading ring', async () => {
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	const { record, run } = runner( statusData(), { [ RESULT ]: apiError( 'Fixture failure.' ) } );
	await run.start();
	expect( [ record.said, run.progress.value, run.label.value, run.finished.value, record.spoken ] ).toEqual( [ [ 'Fixture failure.' ], null, 'loading', false, [] ] );
} );

test( 'stop: a stopped run requests and posts nothing more', async () => {
	let release;
	const ready = new Promise( ( resolve ) => {
		release = resolve;
	} );
	const { api, run } = runner( statusData( { status: { direct: [ PHP_SESSIONS ], async: [ ROUTE_PLAN ] } } ), {}, { assetsReady: () => ready } );
	const done = run.start();
	run.stop();
	release();
	await done;
	expect( api.calls ).toEqual( [] );
} );
