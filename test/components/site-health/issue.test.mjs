/** @jest-environment jsdom */
// One issue of the Status tab (site-health/issue.js), as `tmpl-health-check-issue` prints it and
// site-health.js opens it: the accordion trigger and its panel, a core result's markup inert and a
// plugin's run, a link WordPress runs as a request (R2), and Passed tests.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { HTTPS_HREF, HTTPS_STATUS, PHP_SESSIONS, PHP_VERSION, PLUGIN_VERSION, apiError, coreResult, host, loadContracts, mountSiteHealth, pluginResult, settle, statusData } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	api.reset();
	api.respondWith( async ( method, route ) => {
		if ( route === 'wp-admin/v1/site-health/https' ) {
			return { updated: true, redirect: 'site-health.php?https_updated=1' };
		}
		return { counts: {}, progress: null, label: 'loading', menuCounts: {} };
	} );
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.className = bodyClass;
	delete window.__ran;
	delete window.__pluginRan;
	jest.restoreAllMocks();
	resetContracts();
} );

const mountWith = ( direct, record = host() ) => mountSiteHealth( statusData( { status: { direct, async: [] } } ), record );
const issueOf = ( wrapper, test ) => wrapper.find( `[aria-controls="health-check-accordion-block-${ test }"]` );

test( 'an issue is the classic accordion: heading, trigger with title, badge and icon, and its hidden panel', async () => {
	const wrapper = await mountWith( [ PLUGIN_VERSION ] );
	const heading = wrapper.find( '#health-check-site-status-recommended > h4.health-check-accordion-heading' );
	const trigger = heading.find( 'button.health-check-accordion-trigger' );
	const panel = wrapper.find( '#health-check-site-status-recommended > div#health-check-accordion-block-plugin_version' );
	expect( [
		trigger.attributes( 'type' ),
		trigger.attributes( 'aria-expanded' ),
		trigger.attributes( 'aria-controls' ),
		trigger.find( 'span.title' ).text(),
		trigger.find( 'span.badge' ).classes(),
		trigger.find( 'span.badge' ).text(),
		trigger.find( 'span.icon' ).exists(),
		panel.classes(),
		panel.attributes( 'hidden' ) !== undefined,
		panel.find( '.actions a' ).attributes( 'href' ),
		panel.text().includes( 'The You should remove inactive plugins description.' ),
	] ).toEqual( [ 'button', 'false', 'health-check-accordion-block-plugin_version', 'You should remove inactive plugins', [ 'badge', 'blue' ], 'Security', true, [ 'health-check-accordion-panel' ], true, 'plugins.php', true ] );
} );

test( 'an issue opens and closes: aria-expanded and hidden', async () => {
	const wrapper = await mountWith( [ PLUGIN_VERSION ] );
	const trigger = issueOf( wrapper, 'plugin_version' );
	const panel = () => wrapper.find( '#health-check-accordion-block-plugin_version' );
	await trigger.trigger( 'click' );
	expect( [ trigger.attributes( 'aria-expanded' ), panel().attributes( 'hidden' ) ] ).toEqual( [ 'true', undefined ] );
	await trigger.trigger( 'click' );
	expect( [ trigger.attributes( 'aria-expanded' ), panel().attributes( 'hidden' ) !== undefined ] ).toEqual( [ 'false', true ] );
} );

test( 'an issue without actions has no actions block; one without a badge has no badge', async () => {
	const wrapper = await mountWith( [ coreResult( 'a', 'A', 'good', { badge: null } ) ] );
	expect( [ wrapper.find( '#health-check-accordion-block-a .actions' ).exists(), issueOf( wrapper, 'a' ).find( '.badge' ).exists() ] ).toEqual( [ false, false ] );
} );

test( 'Passed tests toggles the good group and its aria-expanded', async () => {
	const wrapper = await mountWith( [ PHP_SESSIONS, PLUGIN_VERSION ] );
	const button = wrapper.find( '.site-health-view-more button.button.site-health-view-passed' );
	const group = () => wrapper.find( '#health-check-issues-good' );
	expect( [ button.attributes( 'aria-expanded' ), button.attributes( 'aria-controls' ), button.find( 'span.icon' ).exists(), group().classes( 'hidden' ) ] ).toEqual( [ 'false', 'health-check-issues-good', true, true ] );
	await button.trigger( 'click' );
	expect( [ button.attributes( 'aria-expanded' ), group().classes( 'hidden' ) ] ).toEqual( [ 'true', false ] );
	await button.trigger( 'click' );
	expect( [ button.attributes( 'aria-expanded' ), group().classes( 'hidden' ) ] ).toEqual( [ 'false', true ] );
} );

test( 'core inert, plugin legacy: a core result runs nothing and keeps its links; a plugin\'s result runs its script', async () => {
	const core = coreResult( 'php_sessions', 'No PHP sessions detected', 'good', {
		description: '<p>Sessions</p><script>window.__ran=1</script>',
		actions: '<a href="options-reading.php">Fixture link</a><img src=x onerror="window.__ran=1">',
	} );
	const plugin = pluginResult( 'detached_fixture_direct', 'Fixture direct', 'recommended', { description: '<p>Fixture direct</p><script>window.__pluginRan = 1;</script>' } );
	const wrapper = await mountWith( [ core, plugin ] );
	await settle();
	const panel = wrapper.find( '#health-check-accordion-block-php_sessions' );
	expect( [
		panel.find( 'script' ).exists(),
		panel.find( '[onerror]' ).exists(),
		panel.find( '.actions a' ).attributes( 'href' ),
		panel.find( '.actions a' ).text(),
		window.__ran,
		window.__pluginRan,
		wrapper.find( '#health-check-accordion-block-detached_fixture_direct' ).text().includes( 'Fixture direct' ),
	] ).toEqual( [ false, false, 'options-reading.php', 'Fixture link', undefined, 1, true ] );
} );

test( 'core inert: the classes core\'s markup is styled by are kept, no others', async () => {
	const wrapper = await mountWith( [ HTTPS_STATUS, PHP_VERSION ] );
	expect( [
		wrapper.find( '#health-check-accordion-block-https_status .actions a' ).classes(),
		wrapper.find( '#health-check-accordion-block-php_version .actions a .screen-reader-text' ).exists(),
		wrapper.find( '#health-check-accordion-block-php_version .actions a .dashicons.dashicons-external' ).exists(),
	] ).toEqual( [ [ 'button', 'button-primary' ], true, true ] );
} );

test( 'a link of the requests posts its request and opens the answer\'s redirect through the router', async () => {
	const record = host();
	const wrapper = await mountWith( [ HTTPS_STATUS ], record );
	const link = wrapper.find( '#health-check-accordion-block-https_status .actions a' );
	expect( link.attributes( 'href' ) ).toBe( HTTPS_HREF );
	api.calls.length = 0;
	const event = new MouseEvent( 'click', { bubbles: true, cancelable: true, button: 0 } );
	link.element.dispatchEvent( event );
	await settle();
	expect( [ event.defaultPrevented, api.calls.map( ( call ) => [ call.method, call.route, call.payload ] ), record.followed ] ).toEqual( [
		true,
		[ [ 'POST', 'wp-admin/v1/site-health/https', {} ] ],
		[ { redirect: 'site-health.php?https_updated=1' } ],
	] );
} );

test( 'a refused request says its message in a page notice and stays', async () => {
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	api.respondWith( async ( method, route ) => {
		if ( route === 'wp-admin/v1/site-health/https' ) {
			throw apiError( 'It looks like HTTPS is not supported for your website at this point.', 400, 'site_health_https_unsupported' );
		}
		return { counts: {}, progress: null, label: 'loading', menuCounts: {} };
	} );
	const record = host();
	const wrapper = await mountWith( [ HTTPS_STATUS ], record );
	await wrapper.find( '#health-check-accordion-block-https_status .actions a' ).trigger( 'click' );
	await settle();
	expect( [ record.notices.map( ( notice ) => [ notice.type, notice.message ] ), record.followed ] ).toEqual( [ [ [ 'error', 'It looks like HTTPS is not supported for your website at this point.' ] ], [] ] );
} );

test( 'another link of a core result is left to the router; an external one opens in a new tab, as core\'s target="_blank"', async () => {
	const opened = jest.spyOn( window, 'open' ).mockImplementation( () => null );
	const wrapper = await mountWith( [ PLUGIN_VERSION, PHP_VERSION ] );
	api.calls.length = 0;
	const own = new MouseEvent( 'click', { bubbles: true, cancelable: true, button: 0 } );
	wrapper.find( '#health-check-accordion-block-plugin_version .actions a' ).element.dispatchEvent( own );
	const external = new MouseEvent( 'click', { bubbles: true, cancelable: true, button: 0 } );
	wrapper.find( '#health-check-accordion-block-php_version .actions a' ).element.dispatchEvent( external );
	await settle();
	expect( [ own.defaultPrevented, external.defaultPrevented, opened.mock.calls, api.calls ] ).toEqual( [ false, true, [ [ 'https://wordpress.org/support/update-php/', '_blank', 'noopener' ] ], [] ] );
} );
