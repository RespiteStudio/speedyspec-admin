/** @jest-environment jsdom */
// Network Setup (core/network-setup), as wp-admin/network.php shows it: the refusals; step 1's
// blocking notices; step 1's form (network_step1()); step 2 (network_step2()) for reference on a
// network, for an existing network, and with each server's rules; the title and the body class.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import {
	HTACCESS_RULES, STEP2_TEXTS, WPCONFIG_RULES, blockedState, host, loadContracts, mountSetup, referenceData, setupData, step1State, step2Data,
} from './data.mjs';

const bodyClass = document.body.className;
const squash = ( value ) => value.replace( /\s+/g, ' ' ).trim();

beforeEach( async () => {
	api.reset();
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.body.className = bodyClass;
	document.body.innerHTML = '';
	delete window.__ranSetup;
	jest.restoreAllMocks();
	resetContracts();
} );

describe( 'refusal', () => {
	test( 'the classic refusal shows instead of the page, its markup kept (code); failed data says so', async () => {
		const forbidden = await mountSetup( { context: 'site', refusal: { status: 403, heading: null, message: 'Sorry, you are not allowed to manage options for this site.' }, title: 'Create a Network of WordPress Sites' } );
		expect( forbidden.find( '.wp-admin-network-setup-error p' ).text() ).toBe( 'Sorry, you are not allowed to manage options for this site.' );
		expect( forbidden.find( 'form' ).exists() ).toBe( false );

		const constant = await mountSetup( { context: 'site', refusal: { status: 400, heading: null, message: 'You must define the <code>WP_ALLOW_MULTISITE</code> constant as true in your <code>wp-config.php</code> file to allow creation of a Network.' }, title: 'Create a Network of WordPress Sites' } );
		const message = constant.find( '.wp-admin-network-setup-error p' );
		expect( message.text() ).toBe( 'You must define the WP_ALLOW_MULTISITE constant as true in your wp-config.php file to allow creation of a Network.' );
		expect( message.findAll( 'code' ).map( ( code ) => code.text() ) ).toEqual( [ 'WP_ALLOW_MULTISITE', 'wp-config.php' ] );
		expect( constant.find( 'form' ).exists() ).toBe( false );
		expect( constant.find( 'textarea' ).exists() ).toBe( false );

		const failed = await mountSetup( { failed: true } );
		expect( failed.find( '.wp-admin-network-setup-failed' ).text() ).toBe( 'An error occurred while processing your request. Please try again later.' );
		expect( failed.find( 'form' ).exists() ).toBe( false );
		expect( api.calls ).toEqual( [] );
	} );
} );

describe( 'blocked', () => {
	test( 'with active plugins: the deactivate warning and the note, no form; the title and body class', async () => {
		const record = host();
		const wrapper = await mountSetup( setupData( { state: blockedState( 'plugins' ) } ), record );
		const page = wrapper.find( '.wp-admin-network-setup' );
		const notice = page.find( '.notice' );
		expect( notice.classes() ).toEqual( [ 'notice', 'notice-warning' ] );
		expect( notice.text() ).toBe( 'Warning: Please deactivate your plugins before enabling the Network feature.' );
		expect( notice.find( 'strong' ).text() ).toBe( 'Warning:' );
		expect( notice.find( 'a' ).attributes( 'href' ) ).toBe( 'http://example.org/wp-admin/plugins.php?plugin_status=active' );
		expect( page.findAll( ':scope > p' ).map( ( p ) => p.text() ) ).toEqual( [ 'Once the network is created, you may reactivate your plugins.' ] );
		expect( page.find( 'form' ).exists() ).toBe( false );
		expect( page.find( 'h1' ).exists() ).toBe( false );
		expect( record.titles ).toEqual( [ 'Create a Network of WordPress Sites' ] );
		expect( document.body.classList.contains( 'network-php' ) ).toBe( true );
		expect( api.calls ).toEqual( [] );
	} );

	test( 'with DO_NOT_UPGRADE_GLOBAL_TABLES: the error notice alone, no form', async () => {
		const wrapper = await mountSetup( setupData( { state: blockedState( 'constant' ) } ) );
		const page = wrapper.find( '.wp-admin-network-setup' );
		const notice = page.find( '.notice' );
		expect( notice.classes() ).toEqual( [ 'notice', 'error' ] );
		expect( notice.text() ).toBe( 'Error: The constant DO_NOT_UPGRADE_GLOBAL_TABLES cannot be defined when creating a network.' );
		expect( notice.find( 'code' ).text() ).toBe( 'DO_NOT_UPGRADE_GLOBAL_TABLES' );
		expect( page.findAll( ':scope > p' ) ).toHaveLength( 0 );
		expect( page.find( 'form' ).exists() ).toBe( false );
	} );
} );

describe( 'form', () => {
	test( 'page from data: the address choice, the server address and the defaults, in classic\'s markup', async () => {
		const wrapper = await mountSetup();
		const form = wrapper.find( '.wp-admin-network-setup form' );
		expect( form.findAll( ':scope > p:not(.submit)' ).map( ( p ) => squash( p.text() ) ) ).toEqual( [
			'Welcome to the Network installation process!',
			'Fill in the information below and you’ll be on your way to creating a network of WordPress sites. Configuration files will be created in the next step.',
			'Please choose whether you would like sites in your WordPress network to use sub-domains or sub-directories. You cannot change this later.',
			'You will need a wildcard DNS record if you are going to use the virtual host (sub-domain) functionality.',
		] );
		expect( form.findAll( 'h2' ).map( ( h2 ) => h2.text() ) ).toEqual( [ 'Addresses of Sites in your Network', 'Network Details' ] );
		expect( form.find( 'strong' ).text() ).toBe( 'You cannot change this later.' );

		const [ choice, details ] = form.findAll( 'table.form-table' );
		expect( choice.attributes( 'role' ) ).toBe( 'presentation' );
		const radios = choice.findAll( 'input[type="radio"][name="subdomain_install"]' );
		expect( radios.map( ( radio ) => [ radio.attributes( 'value' ), radio.element.checked, squash( radio.element.closest( 'label' ).textContent ) ] ) ).toEqual( [
			[ '1', true, 'Sub-domains' ],
			[ '0', false, 'Sub-directories' ],
		] );
		expect( choice.findAll( 'td' ).map( ( td ) => td.text() ) ).toEqual( [ 'like site1.example.org and site2.example.org', 'like example.org/site1 and example.org/site2' ] );
		expect( choice.findAll( 'td code' ) ).toHaveLength( 4 );

		expect( details.findAll( 'tr' ).map( ( tr ) => squash( tr.find( 'th' ).text() ) ) ).toEqual( [ 'Server Address', 'Network Title', 'Network Admin Email' ] );
		expect( details.find( 'tr td' ).text() ).toBe( 'The internet address of your network will be example.org.' );
		expect( details.find( 'tr td code' ).text() ).toBe( 'example.org' );
		const title = details.find( '#sitename' );
		expect( [ title.attributes( 'name' ), title.attributes( 'type' ), title.attributes( 'size' ), title.attributes( 'aria-describedby' ), title.element.value ] ).toEqual( [ 'sitename', 'text', '45', 'sitename-desc', 'Detached Sites' ] );
		expect( details.find( 'label[for="sitename"]' ).text() ).toBe( 'Network Title' );
		expect( details.find( 'p.description#sitename-desc' ).text() ).toBe( 'What would you like to call your network?' );
		const email = details.find( '#email' );
		expect( [ email.attributes( 'name' ), email.attributes( 'type' ), email.attributes( 'size' ), email.attributes( 'aria-describedby' ), email.element.value ] ).toEqual( [ 'email', 'text', '45', 'email-desc', 'owner@example.org' ] );
		expect( details.find( 'label[for="email"]' ).text() ).toBe( 'Network Admin Email' );
		expect( details.find( 'p.description#email-desc' ).text() ).toBe( 'Your email address.' );

		const submit = form.find( 'p.submit input[type="submit"]' );
		expect( [ submit.attributes( 'id' ), submit.attributes( 'name' ), submit.classes().join( ' ' ), submit.element.value ] ).toEqual( [ 'submit', 'submit', 'button button-primary', 'Install' ] );
		expect( form.find( '.notice' ).exists() ).toBe( false );
		expect( api.calls ).toEqual( [] );
	} );

	test( 'page from data: a fixed address kind, www, the Apache notice and the wp-content warning', async () => {
		const wrapper = await mountSetup( setupData( { state: step1State( {
			hostname: 'www.example.org',
			addresses: { mode: 'fixed', examples: null, fixed: { reason: 'localhost', label: 'Sub-directory Installation', message: 'Because you are using <code>localhost</code>, the sites in your WordPress network must use sub-directories.', warning: 'Warning: The main site in a sub-directory installation will need to use a modified permalink structure, potentially breaking existing links.' } },
			www: { message: 'You should consider changing your site domain to <code>example.org</code> before enabling the network feature.' },
			serverAddress: 'The internet address of your network will be <code>www.example.org</code>.',
			apache: { type: 'updated', message: '<p><strong>Warning:</strong> <p>Please make sure the Apache <code>mod_rewrite</code> module is installed as it will be used at the end of this installation.</p><p>If <code>mod_rewrite</code> is disabled, ask your administrator.</p>' },
			subdirectoryWarning: '<strong>Warning:</strong> Subdirectory networks may not be fully compatible with custom wp-content directories.',
			defaults: { sitename: 'Detached Sites', email: 'owner@example.org', subdomain_install: false },
		} ) } ) );
		const form = wrapper.find( '.wp-admin-network-setup form' );
		expect( form.find( 'input[type="radio"]' ).exists() ).toBe( false );
		const notices = form.findAll( '.notice' );
		expect( notices.map( ( notice ) => notice.classes().join( ' ' ) ) ).toEqual( [ 'notice updated inline', 'notice error inline' ] );
		expect( notices[ 0 ].findAll( 'p' ).map( ( p ) => p.text() ) ).toEqual( [
			'Warning:',
			'Please make sure the Apache mod_rewrite module is installed as it will be used at the end of this installation.',
			'If mod_rewrite is disabled, ask your administrator.',
		] );
		expect( notices[ 1 ].find( 'p' ).text() ).toBe( 'Warning: Subdirectory networks may not be fully compatible with custom wp-content directories.' );
		expect( form.findAll( 'h2' ).map( ( h2 ) => h2.text() ) ).toEqual( [ 'Server Address', 'Network Details' ] );
		const [ server, details ] = form.findAll( 'table.form-table' );
		expect( [ server.find( 'th' ).attributes( 'scope' ), server.find( 'th' ).text(), server.find( 'td' ).text() ] ).toEqual( [ 'row', 'Server Address', 'The internet address of your network will be www.example.org.' ] );
		const rows = details.findAll( 'tr' );
		expect( rows.map( ( tr ) => squash( tr.find( 'th' ).text() ) ) ).toEqual( [ 'Sub-directory Installation', 'Network Title', 'Network Admin Email' ] );
		expect( squash( rows[ 0 ].find( 'td' ).text() ) ).toBe( 'Because you are using localhost, the sites in your WordPress network must use sub-directories. Warning: The main site in a sub-directory installation will need to use a modified permalink structure, potentially breaking existing links.' );
		expect( rows[ 0 ].find( 'td strong' ).text() ).toBe( 'Warning: The main site in a sub-directory installation will need to use a modified permalink structure, potentially breaking existing links.' );
	} );

	test( 'stored text is inert: the defaults are field values, and markup in the texts never runs', async () => {
		const evil = '<img src=x onerror="window.__ranSetup=1"> {{ 7 * 7 }}';
		const wrapper = await mountSetup( setupData( { state: step1State( { defaults: { sitename: evil, email: evil, subdomain_install: false } } ), texts: { ...setupData().texts, welcome: evil } } ) );
		expect( wrapper.find( '#sitename' ).element.value ).toBe( evil );
		expect( wrapper.find( '#email' ).element.value ).toBe( evil );
		expect( wrapper.find( 'input[name="subdomain_install"][value="0"]' ).element.checked ).toBe( true );
		expect( wrapper.find( 'img' ).exists() ).toBe( false );
		expect( window.__ranSetup ).toBeUndefined();
	} );
} );

describe( 'reference', () => {
	test( 'on a network: the reference text, no Enabling the Network, the rules read-only with their labels, no form and no Log In', async () => {
		const record = host();
		const wrapper = await mountSetup( referenceData(), record );
		const page = wrapper.find( '.wp-admin-network-setup' );
		expect( page.find( ':scope > p' ).text() ).toBe( STEP2_TEXTS.reference );
		expect( page.find( 'h2' ).exists() ).toBe( false );
		expect( page.find( '.notice' ).exists() ).toBe( false );
		expect( page.find( 'form' ).exists() ).toBe( false );
		expect( page.find( 'input' ).exists() ).toBe( false );

		const items = page.findAll( 'ol > li' );
		expect( items ).toHaveLength( 2 );
		expect( squash( items[ 0 ].find( 'p#network-wpconfig-rules-description' ).text() ) ).toBe( 'Add the following to your wp-config.php file in /var/www/ above the line reading /* That’s all, stop editing! Happy publishing. */:' );
		expect( items[ 0 ].find( 'p.configuration-rules-label label[for="network-wpconfig-rules"]' ).text() ).toBe( 'Network configuration rules for wp-config.php' );
		const wpconfig = items[ 0 ].find( 'textarea#network-wpconfig-rules' );
		expect( [ wpconfig.classes().join( ' ' ), wpconfig.element.readOnly, wpconfig.attributes( 'cols' ), wpconfig.attributes( 'rows' ), wpconfig.attributes( 'aria-describedby' ), wpconfig.element.value ] )
			.toEqual( [ 'code', true, '100', '7', 'network-wpconfig-rules-description', WPCONFIG_RULES ] );
		expect( items[ 0 ].find( '#network-wpconfig-authentication' ).exists() ).toBe( false );

		expect( squash( items[ 1 ].find( 'p#network-htaccess-rules-description' ).text() ) ).toBe( 'Add the following to your .htaccess file in /var/www/, replacing other WordPress rules:' );
		expect( items[ 1 ].find( 'label[for="network-htaccess-rules"]' ).text() ).toBe( 'Network configuration rules for .htaccess' );
		const htaccess = items[ 1 ].find( 'textarea#network-htaccess-rules' );
		expect( [ htaccess.element.readOnly, htaccess.attributes( 'rows' ), htaccess.attributes( 'aria-describedby' ), htaccess.element.value ] )
			.toEqual( [ true, String( HTACCESS_RULES.split( '\n' ).length ), 'network-htaccess-rules-description', HTACCESS_RULES ] );
		expect( page.find( 'a[href$="wp-login.php"]' ).exists() ).toBe( false );
		expect( record.titles ).toEqual( [ 'Network Setup' ] );
		expect( document.body.classList.contains( 'setup-php' ) ).toBe( true );
	} );

	test( 'an existing network on a single site: the warning, the note, Enabling the Network with the caution, the Log In link', async () => {
		const wrapper = await mountSetup( step2Data( {}, { origin: 'existing' } ) );
		const page = wrapper.find( '.wp-admin-network-setup' );
		const [ warning, caution ] = page.findAll( '.notice' );
		expect( warning.classes() ).toEqual( [ 'notice', 'error' ] );
		expect( warning.find( 'p' ).text() ).toBe( 'Warning: An existing WordPress network was detected.' );
		expect( page.findAll( ':scope > p' ).map( ( p ) => squash( p.text() ) ) ).toEqual( [
			STEP2_TEXTS.existingNote,
			STEP2_TEXTS.enablingIntro,
			'Once you complete these steps, your network is enabled and configured. You will have to log in again. Log In',
		] );
		expect( page.find( 'h2' ).text() ).toBe( 'Enabling the Network' );
		expect( caution.classes() ).toEqual( [ 'notice', 'notice-warning', 'inline' ] );
		expect( caution.find( 'p' ).text() ).toBe( 'Caution: You should back up your existing wp-config.php and .htaccess files.' );
		expect( page.find( 'a' ).attributes( 'href' ) ).toBe( 'http://example.org/wp-login.php' );
		expect( page.find( 'a' ).text() ).toBe( 'Log In' );
	} );

	test( 'after the install: no reference or existing text; the missing keys, the IIS rules, the wp-content warning; nginx links its documentation', async () => {
		const salts = "\ndefine( 'AUTH_KEY', 'a' );\ndefine( 'NONCE_SALT', 'b' );";
		const iis = await mountSetup( step2Data( {}, {
			keysMissing: { count: 2, description: 'These unique authentication keys are also missing from your <code>wp-config.php</code> file.', salts },
			server: 'iis',
			serverInstruction: 'Add the following to your <code>web.config</code> file in <code>/var/www/</code>, <strong>replacing</strong> other WordPress rules:',
			serverLabel: 'Network configuration rules for <code>web.config</code>',
			serverRules: '<?xml version="1.0" encoding="UTF-8"?>\n<configuration/>\n',
			serverRulesId: 'network-webconfig-rules',
			subdirectoryWarning: true,
		} ) );
		const page = iis.find( '.wp-admin-network-setup' );
		expect( page.findAll( '.notice' ) ).toHaveLength( 1 );
		expect( page.text() ).not.toContain( STEP2_TEXTS.reference );
		expect( page.text() ).not.toContain( 'An existing WordPress network was detected.' );
		const keys = page.find( 'p#network-wpconfig-authentication-description' );
		expect( squash( keys.text() ) ).toBe( 'These unique authentication keys are also missing from your wp-config.php file. To make your installation more secure, you should also add:' );
		expect( page.find( 'label[for="network-wpconfig-authentication"]' ).text() ).toBe( 'Network configuration authentication keys' );
		const authentication = page.find( 'textarea#network-wpconfig-authentication' );
		expect( [ authentication.attributes( 'rows' ), authentication.element.readOnly, authentication.element.value ] ).toEqual( [ '2', true, salts ] );
		const webconfig = page.find( 'textarea#network-webconfig-rules' );
		expect( [ webconfig.attributes( 'rows' ), webconfig.attributes( 'aria-describedby' ), webconfig.element.value ] ).toEqual( [ '20', 'network-webconfig-rules-description', '<?xml version="1.0" encoding="UTF-8"?>\n<configuration/>\n' ] );
		expect( page.find( 'ol > li:nth-child(2) > p:not([id]) > strong' ).text() ).toBe( STEP2_TEXTS.subdirectoryWarning );

		const nginx = await mountSetup( step2Data( {}, {
			server: 'nginx',
			serverInstruction: 'It seems your network is running with Nginx web server. <a href="https://developer.wordpress.org/advanced-administration/server/web-server/nginx/">Learn more about further configuration</a>.',
			serverLabel: null,
			serverRules: null,
			serverRulesId: null,
			subdirectoryWarning: false,
		} ) );
		const second = nginx.find( '.wp-admin-network-setup ol > li:nth-child(2)' );
		expect( second.text() ).toBe( 'It seems your network is running with Nginx web server. Learn more about further configuration.' );
		expect( second.find( 'a' ).attributes( 'href' ) ).toBe( 'https://developer.wordpress.org/advanced-administration/server/web-server/nginx/' );
		expect( nginx.findAll( 'textarea' ) ).toHaveLength( 1 );
	} );

	test( 'the rules are text: markup in a rule block or a path never runs', async () => {
		const evil = '</textarea><img src=x onerror="window.__ranSetup=1"> {{ 7 * 7 }}';
		const wrapper = await mountSetup( referenceData( { wpconfig: { ...step2Data().state.wpconfig, rules: evil }, serverRules: evil } ) );
		expect( wrapper.find( '#network-wpconfig-rules' ).element.value ).toBe( evil );
		expect( wrapper.find( '#network-htaccess-rules' ).element.value ).toBe( evil );
		expect( wrapper.find( 'img' ).exists() ).toBe( false );
		expect( window.__ranSetup ).toBeUndefined();
	} );
} );
