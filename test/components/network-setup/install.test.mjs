/** @jest-environment jsdom */
// Network Setup's Install (core/network-setup), as wp-admin/network.php's POST does (:92-111):
// Install posts the form's fields to the install route and shows the step the answer gives, step 2
// after the install, step 1 again with the errors; the typed values stay on step 1, and a failed
// request says WordPress's message and keeps them.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { INSTALL_ROUTE, STEP2_TEXTS, WPCONFIG_RULES, apiError, host, loadContracts, mountSetup, settle, setupData, step1State, step2Data } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	api.reset();
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.body.className = bodyClass;
	document.body.innerHTML = '';
	jest.restoreAllMocks();
	resetContracts();
} );

/** Types the form's values and presses Install. */
async function install( wrapper, { sitename, email, subdomain } = {} ) {
	if ( undefined !== sitename ) {
		await wrapper.find( '#sitename' ).setValue( sitename );
	}
	if ( undefined !== email ) {
		await wrapper.find( '#email' ).setValue( email );
	}
	if ( undefined !== subdomain ) {
		await wrapper.find( `input[name="subdomain_install"][value="${ subdomain ? 1 : 0 }"]` ).setValue( true );
	}
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
}

describe( 'step 2', () => {
	test( 'Install posts the typed fields to the install route and shows the step 2 it answers, with the Log In link', async () => {
		api.respondWith( async () => step2Data() );
		const wrapper = await mountSetup();
		await install( wrapper, { sitename: 'Marked Network', email: 'marked@example.org', subdomain: false } );
		expect( api.calls ).toEqual( [ { method: 'POST', route: INSTALL_ROUTE, payload: { subdomain_install: false, sitename: 'Marked Network', email: 'marked@example.org' } } ] );

		const page = wrapper.find( '.wp-admin-network-setup' );
		expect( page.find( 'form' ).exists() ).toBe( false );
		expect( page.find( 'h2' ).text() ).toBe( 'Enabling the Network' );
		expect( page.text() ).not.toContain( STEP2_TEXTS.reference );
		expect( page.text() ).not.toContain( 'An existing WordPress network was detected.' );
		expect( page.find( '#network-wpconfig-rules' ).element.value ).toBe( WPCONFIG_RULES );
		const login = page.find( 'a' );
		expect( [ login.text(), login.attributes( 'href' ) ] ).toEqual( [ 'Log In', 'http://example.org/wp-login.php' ] );
	} );

	test( 'with a fixed address kind no subdomain_install is posted, as classic\'s form has no choice; the wildcard error shows above step 2', async () => {
		api.respondWith( async () => step2Data( {}, { error: '<strong>Warning:</strong> Wildcard DNS may not be configured correctly!', subdomainInstall: true } ) );
		const wrapper = await mountSetup( setupData( { state: step1State( { addresses: { mode: 'fixed', examples: null, fixed: { reason: 'existing', label: 'Sub-domain Installation', message: 'Because your installation is not new, the sites in your WordPress network must use sub-domains.', warning: 'The main site in a sub-directory installation will need to use a modified permalink structure, potentially breaking existing links.' } } } ) } ) );
		await install( wrapper );
		expect( api.calls.map( ( call ) => call.payload ) ).toEqual( [ { sitename: 'Detached Sites', email: 'owner@example.org' } ] );
		const error = wrapper.find( '.wp-admin-network-setup > .notice' );
		expect( error.classes() ).toEqual( [ 'notice', 'error' ] );
		expect( error.text() ).toBe( 'Warning: Wildcard DNS may not be configured correctly!' );
	} );
} );

describe( 'errors keep values', () => {
	test( 'an answer of step 1 with errors shows The network could not be created. and the messages; the typed values stay', async () => {
		api.respondWith( async () => setupData( { state: step1State( {
			errors: [ 'You must provide a valid email address.' ],
			// Classic shows the site's address again for an invalid one; the typed one stays.
			defaults: { sitename: 'Marked Network', email: 'owner@example.org', subdomain_install: false },
		} ) } ) );
		const wrapper = await mountSetup();
		await install( wrapper, { sitename: 'Marked Network', email: 'not-an-email', subdomain: false } );
		const error = wrapper.find( 'form > .notice' );
		expect( error.classes() ).toEqual( [ 'notice', 'error' ] );
		expect( error.findAll( 'p' ).map( ( p ) => p.text() ) ).toEqual( [ 'Error: The network could not be created.', 'You must provide a valid email address.' ] );
		expect( error.find( 'p strong' ).text() ).toBe( 'Error:' );
		expect( wrapper.find( '#sitename' ).element.value ).toBe( 'Marked Network' );
		expect( wrapper.find( '#email' ).element.value ).toBe( 'not-an-email' );
		expect( wrapper.find( 'input[name="subdomain_install"][value="0"]' ).element.checked ).toBe( true );
		expect( wrapper.find( 'input[type="submit"]' ).element.disabled ).toBe( false );

		// Install again posts what is typed.
		await install( wrapper, { email: 'marked@example.org' } );
		expect( api.calls.map( ( call ) => call.payload ) ).toEqual( [
			{ subdomain_install: false, sitename: 'Marked Network', email: 'not-an-email' },
			{ subdomain_install: false, sitename: 'Marked Network', email: 'marked@example.org' },
		] );
	} );

	test( 'a failed request says WordPress\'s message in a page notice, as text; the form and its values stay', async () => {
		const record = host();
		api.respondWith( async () => {
			throw apiError( 'Fixture failure.' );
		} );
		const wrapper = await mountSetup( setupData(), record );
		await install( wrapper, { sitename: 'Marked Network', email: 'marked@example.org' } );
		expect( record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'Fixture failure.' ] ] );
		expect( wrapper.find( '#sitename' ).element.value ).toBe( 'Marked Network' );
		expect( wrapper.find( '#email' ).element.value ).toBe( 'marked@example.org' );
		expect( wrapper.find( 'input[type="submit"]' ).element.disabled ).toBe( false );

		// The route's refusal carries markup: said as its text.
		api.respondWith( async () => {
			throw apiError( '<strong>Warning:</strong> Please <a href="http://example.org/wp-admin/plugins.php?plugin_status=active">deactivate your plugins</a> before enabling the Network feature.', 400, 'network_setup_blocked', { blocked: 'plugins' } );
		} );
		await install( wrapper );
		expect( record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'Fixture failure.', 'Warning: Please deactivate your plugins before enabling the Network feature.' ] );
		expect( wrapper.find( 'form' ).exists() ).toBe( true );
	} );

	test( 'Install is disabled while the request runs: a second press posts nothing', async () => {
		let answer;
		api.respondWith( () => new Promise( ( resolve ) => {
			answer = resolve;
		} ) );
		const wrapper = await mountSetup();
		await install( wrapper );
		expect( wrapper.find( 'input[type="submit"]' ).element.disabled ).toBe( true );
		await install( wrapper );
		expect( api.calls ).toHaveLength( 1 );
		answer( step2Data() );
		await settle();
		expect( wrapper.find( '#network-wpconfig-rules' ).exists() ).toBe( true );
	} );
} );

describe( 'focus and announcement (classic loads a new page each time)', () => {
	/** The host's heading, as PageHost renders it. */
	function hostHeading() {
		const page = document.createElement( 'div' );
		page.id = 'wp-admin-page';
		page.innerHTML = '<h1 class="wp-heading-inline" tabindex="-1">Create a Network of WordPress Sites</h1>';
		document.body.append( page );
		return page.querySelector( 'h1' );
	}

	test( 'a step change moves focus to the host\'s h1', async () => {
		const heading = hostHeading();
		api.respondWith( async () => step2Data() );
		const wrapper = await mountSetup();
		wrapper.find( 'input[type="submit"]' ).element.focus();
		await install( wrapper );
		expect( wrapper.find( '#network-wpconfig-rules' ).exists() ).toBe( true );
		expect( document.activeElement ).toBe( heading );
	} );

	test( 'step 1 again with errors focuses the error notice and says its text', async () => {
		const heading = hostHeading();
		const record = host();
		api.respondWith( async () => setupData( { state: step1State( { errors: [ 'You must provide a valid email address.' ] } ) } ) );
		const wrapper = await mountSetup( setupData(), record );
		wrapper.find( 'input[type="submit"]' ).element.focus();
		await install( wrapper, { email: 'not-an-email' } );
		const error = wrapper.find( 'form > .notice.error' );
		expect( error.attributes( 'tabindex' ) ).toBe( '-1' );
		expect( document.activeElement ).toBe( error.element );
		expect( document.activeElement ).not.toBe( heading );
		expect( record.spoken ).toEqual( [ 'Error: The network could not be created. You must provide a valid email address.' ] );
		expect( record.notices ).toEqual( [] );
	} );
} );
