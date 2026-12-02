/** @jest-environment jsdom */
// Network Settings (core/network-settings), as wp-admin/network/settings.php prints it (:104-503):
// the sections WordPress gives, each heading with its id and table, every row's control with
// classic's name, id, classes, value and description; the messages; what plugins print on
// wpmu_options with the note above it; Save Changes; the refusal, the failed data, the title and
// the body class.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { baseSections, languageData, languageSection, loadContracts, menuSection, mountSettings, host, settingsData, settle } from './data.mjs';

const bodyClass = document.body.className;
const flat = ( wrapper ) => wrapper.text().replace( /\s+/g, ' ' ).trim();

beforeEach( async () => {
	api.reset();
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.body.className = bodyClass;
	document.body.innerHTML = '';
	delete window.__ran;
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'page from data: the sections in order, each heading with its id, then Save Changes; the title and body class', async () => {
	const record = host();
	const wrapper = await mountSettings( settingsData(), record );
	const form = wrapper.find( '.wp-admin-network-settings form' );
	expect( form.attributes( 'method' ) ).toBe( 'post' );
	expect( form.attributes( 'novalidate' ) ).toBeDefined();
	expect( form.findAll( 'h2' ).map( ( h2 ) => [ h2.attributes( 'id' ), h2.text() ] ) ).toEqual( [
		[ 'wp-settings-section-operational-settings', 'Operational Settings' ],
		[ 'wp-settings-section-registration-settings', 'Registration Settings' ],
		[ 'wp-settings-section-new-site-settings', 'New Site Settings' ],
		[ 'wp-settings-section-upload-settings', 'Upload Settings' ],
		[ 'wp-settings-section-menu-settings', 'Menu Settings' ],
	] );
	expect( form.findAll( 'table.form-table' ) ).toHaveLength( 5 );
	expect( form.findAll( 'table.form-table[role="presentation"]' ) ).toHaveLength( 4 );
	expect( form.find( 'table#menu' ).attributes( 'role' ) ).toBeUndefined();
	const headings = form.findAll( 'th[scope="row"]' ).map( ( th ) => flat( th ) );
	expect( headings ).toEqual( [
		'Network Title', 'Network Admin Email',
		'Allow new registrations', 'Registration notification', 'Add Users', 'Banned Names', 'Limited Email Registrations', 'Banned Email Domains',
		'Welcome Email', 'Welcome User Email', 'First Post', 'First Page', 'First Comment', 'First Comment Author', 'First Comment Email', 'First Comment URL',
		'Site upload space', 'Upload file types', 'Max upload file size',
		'Enable administration menus',
	] );
	const submit = form.find( 'p.submit input#submit' );
	expect( [ submit.attributes( 'type' ), submit.attributes( 'name' ), submit.element.value ] ).toEqual( [ 'submit', 'submit', 'Save Changes' ] );
	expect( submit.classes() ).toEqual( [ 'button', 'button-primary' ] );
	expect( form.find( '.language-install-spinner' ).exists() ).toBe( false );
	expect( form.find( '.wp-admin-plugin-note' ).exists() ).toBe( false );
	expect( wrapper.find( '.notice' ).exists() ).toBe( false );
	expect( record.titles ).toEqual( [ 'Network Settings' ] );
	expect( document.body.classList.contains( 'settings-php' ) ).toBe( true );
} );

test( 'page from data: every control with classic\'s name, id, type, classes, value and description', async () => {
	const wrapper = await mountSettings();
	const attrs = ( selector, names ) => names.map( ( name ) => wrapper.find( selector ).attributes( name ) );
	expect( attrs( 'input#site_name', [ 'name', 'type', 'class' ] ) ).toEqual( [ 'site_name', 'text', 'regular-text' ] );
	expect( wrapper.find( 'input#site_name' ).element.value ).toBe( 'Detached Network' );
	expect( wrapper.find( 'label[for="site_name"]' ).text() ).toBe( 'Network Title' );
	expect( attrs( 'input#admin_email', [ 'name', 'type', 'class', 'aria-describedby' ] ) ).toEqual( [ 'new_admin_email', 'email', 'regular-text', 'admin-email-desc' ] );
	expect( wrapper.find( 'input#admin_email' ).element.value ).toBe( 'network@example.org' );
	expect( wrapper.find( 'p.description#admin-email-desc strong' ).text() ).toBe( 'The new address will not become active until confirmed.' );

	// Registration: four radios in a fieldset with its legend, the stored one checked.
	const radios = wrapper.findAll( 'input[name="registration"]' );
	expect( radios.map( ( radio ) => [ radio.attributes( 'id' ), radio.attributes( 'value' ), radio.element.checked ] ) ).toEqual( [
		[ 'registration1', 'none', true ], [ 'registration2', 'user', false ], [ 'registration3', 'blog', false ], [ 'registration4', 'all', false ],
	] );
	expect( wrapper.find( 'fieldset legend.screen-reader-text' ).text() ).toBe( 'Allow new registrations' );
	expect( attrs( 'input#registrationnotification', [ 'name', 'type', 'value' ] ) ).toEqual( [ 'registrationnotification', 'checkbox', 'yes' ] );
	expect( wrapper.find( 'input#registrationnotification' ).element.checked ).toBe( true );
	expect( wrapper.find( 'tr#addnewusers input#add_new_users' ).attributes( 'value' ) ).toBe( '1' );
	expect( wrapper.find( 'input#add_new_users' ).element.checked ).toBe( false );
	expect( flat( wrapper.find( 'tr#addnewusers label' ) ) ).toBe( 'Allow site administrators to add new users to their site via the "Users → Add User" page' );
	expect( attrs( 'input#illegal_names', [ 'class', 'size', 'aria-describedby' ] ) ).toEqual( [ 'large-text', '45', 'illegal-names-desc' ] );
	expect( attrs( 'textarea#limited_email_domains', [ 'name', 'cols', 'rows', 'class' ] ) ).toEqual( [ 'limited_email_domains', '45', '5', undefined ] );
	expect( attrs( 'textarea#welcome_email', [ 'class', 'rows', 'cols', 'aria-describedby' ] ) ).toEqual( [ 'large-text', '5', '45', 'welcome-email-desc' ] );
	expect( wrapper.find( 'textarea#welcome_email' ).element.value ).toBe( 'Howdy USERNAME' );
	expect( attrs( 'input#first_comment_url', [ 'type', 'size', 'class' ] ) ).toEqual( [ 'text', '40', undefined ] );
	expect( wrapper.find( 'p.description#first-comment-url-desc' ).text() ).toBe( 'The URL for the first comment on a new site.' );

	// Upload: the checkbox posts 0, the number sits in the sentence, the hidden descriptions.
	const space = wrapper.find( 'input#upload_space_check_disabled' );
	expect( [ space.attributes( 'name' ), space.attributes( 'value' ), space.element.checked ] ).toEqual( [ 'upload_space_check_disabled', '0', true ] );
	expect( attrs( 'input#blog_upload_space', [ 'name', 'type', 'min', 'style', 'aria-describedby' ] ) ).toEqual( [ 'blog_upload_space', 'number', '0', 'width: 100px;', 'blog-upload-space-desc' ] );
	expect( wrapper.find( 'input#blog_upload_space' ).element.value ).toBe( '100' );
	const spaceCell = wrapper.find( 'input#upload_space_check_disabled' ).element.closest( 'td' );
	expect( spaceCell.querySelectorAll( 'label' ) ).toHaveLength( 2 );
	expect( spaceCell.querySelectorAll( 'label' )[ 0 ].textContent.trim() ).toBe( 'Limit total size of files uploaded to' );
	expect( spaceCell.querySelectorAll( 'label' )[ 1 ].textContent.trim() ).toBe( 'MB' );
	expect( wrapper.find( 'p.screen-reader-text#blog-upload-space-desc' ).text() ).toBe( 'Size in megabytes' );
	expect( attrs( 'input#fileupload_maxk', [ 'type', 'min', 'aria-describedby' ] ) ).toEqual( [ 'number', '0', 'fileupload-maxk-desc' ] );
	expect( wrapper.find( 'input#fileupload_maxk' ).element.closest( 'td' ).textContent.replace( /\s+/g, ' ' ) ).toContain( 'KB' );
	expect( wrapper.find( 'p.screen-reader-text#fileupload-maxk-desc' ).text() ).toBe( 'Size in kilobytes' );

	// Menu: a checkbox per menu, in a fieldset.
	const menu = wrapper.find( 'table#menu input[name="menu_items[plugins]"]' );
	expect( [ menu.attributes( 'type' ), menu.attributes( 'value' ), menu.element.checked ] ).toEqual( [ 'checkbox', '1', false ] );
	expect( flat( wrapper.find( 'table#menu label' ) ) ).toBe( 'Plugins' );
} );

test( 'page from data: Language only when the data gives it, with its groups and installed marks; the NOBLOGREDIRECT note', async () => {
	const wrapper = await mountSettings( settingsData( {
		sections: [ ...baseSections(), languageSection( 'de_DE' ), menuSection( [ 'plugins' ] ) ],
		language: languageData( 'de_DE' ),
		registrationNote: 'If registration is disabled, please set <code>NOBLOGREDIRECT</code> in <code>wp-config.php</code> to a URL you will redirect visitors to if they visit a non-existent site.',
	} ) );
	expect( wrapper.find( 'h2#wp-settings-section-language-settings' ).text() ).toBe( 'Language Settings' );
	expect( wrapper.find( 'label[for="WPLANG"] .dashicons-translation' ).exists() ).toBe( true );
	const select = wrapper.find( 'select#WPLANG' );
	expect( select.attributes( 'name' ) ).toBe( 'WPLANG' );
	expect( select.element.value ).toBe( 'de_DE' );
	expect( select.findAll( 'optgroup' ).map( ( group ) => group.attributes( 'label' ) ) ).toEqual( [ 'Installed', 'Available' ] );
	expect( select.findAll( 'option' ).map( ( option ) => [ option.attributes( 'value' ), option.text(), option.attributes( 'data-installed' ) ] ) ).toEqual( [
		[ '', 'English (United States)', '1' ], [ 'de_DE', 'Deutsch', '1' ], [ 'fr_FR', 'Français', undefined ],
	] );
	expect( wrapper.find( 'table#menu input[name="menu_items[plugins]"]' ).element.checked ).toBe( true );
	expect( wrapper.findAll( 'fieldset p.description code' ).map( ( code ) => code.text() ) ).toEqual( [ 'NOBLOGREDIRECT', 'wp-config.php' ] );

	const without = await mountSettings( settingsData( { sections: baseSections(), menuItems: [] } ) );
	expect( without.find( 'select#WPLANG' ).exists() ).toBe( false );
	expect( without.find( 'table#menu' ).exists() ).toBe( false );
	expect( without.findAll( 'h2' ) ).toHaveLength( 4 );
} );

test( 'page from data: the messages above the form, with their ids and types', async () => {
	const wrapper = await mountSettings( settingsData( {
		messages: [
			{ type: 'success', markup: '<strong>Settings saved.</strong>', dismissible: true, id: 'message', cancel: false },
			{ type: 'success', markup: '<strong>Network admin email updated.</strong>', dismissible: true, id: null, cancel: false },
		],
	} ) );
	const notices = wrapper.findAll( '.wp-admin-network-settings > .notice' );
	expect( notices.map( ( notice ) => [ notice.attributes( 'id' ), notice.classes().join( ' ' ), notice.find( 'p strong' ).text() ] ) ).toEqual( [
		[ 'message', 'notice notice-success is-dismissible', 'Settings saved.' ],
		[ undefined, 'notice notice-success is-dismissible', 'Network admin email updated.' ],
	] );
	await notices[ 0 ].find( 'button.notice-dismiss' ).trigger( 'click' );
	expect( wrapper.find( '#message' ).exists() ).toBe( false );
} );

test( 'page from data: values and labels are text, never markup', async () => {
	const evil = '<img src=x onerror="window.__ran=1"> {{ 7 * 7 }}';
	const wrapper = await mountSettings( settingsData( { sections: [ ...baseSections( { values: { site_name: evil, first_post: evil, welcome_email: evil } } ), menuSection() ], menuItems: [ { key: 'plugins', label: evil } ] } ) );
	expect( wrapper.find( 'input#site_name' ).element.value ).toBe( evil );
	expect( wrapper.find( 'textarea#first_post' ).element.value ).toBe( evil );
	expect( wrapper.find( 'textarea#welcome_email' ).element.value ).toBe( evil );
	expect( wrapper.find( 'form img' ).exists() ).toBe( false );
	expect( flat( wrapper.find( 'table#menu label' ) ) ).toBe( evil );
	expect( window.__ran ).toBeUndefined();
} );

test( 'page from data: the refusal shows the classic message instead of the form; failed data says so', async () => {
	const refused = await mountSettings( { context: 'network', refusal: { status: 403, heading: null, message: 'Sorry, you are not allowed to access this page.' }, title: 'Network Settings' } );
	expect( refused.find( '.wp-admin-network-settings-error p' ).text() ).toBe( 'Sorry, you are not allowed to access this page.' );
	expect( refused.find( 'form' ).exists() ).toBe( false );
	const failed = await mountSettings( { failed: true } );
	expect( failed.find( '.wp-admin-network-settings-failed' ).text() ).toBe( 'An error occurred while processing your request. Please try again later.' );
	expect( failed.find( 'form' ).exists() ).toBe( false );
} );

test( 'plugin output: wpmu_options output through LegacyHtml after the Menu section, its script run, the note above it; its fields are not posted', async () => {
	const html = '<table class="form-table detached-fixture-wpmu"><tr><th>Fixture option</th><td><input name="detached_fixture_option" value="kept"><script>window.__ran = 1;</script></td></tr></table>';
	api.respondWith( async () => settingsData() );
	const wrapper = await mountSettings( settingsData( { pluginFieldsHtml: html, pluginFieldsNote: 'This screen does not save the fields plugins add to this form.' } ) );
	const form = wrapper.find( 'form' ).element;
	await settle();
	const legacy = form.querySelector( '.wp-admin-legacy-html' );
	expect( legacy ).not.toBeNull();
	expect( window.__ran ).toBe( 1 );
	expect( legacy.querySelector( 'input[name="detached_fixture_option"]' ).value ).toBe( 'kept' );
	const note = form.querySelector( '.wp-admin-plugin-note' );
	expect( note.textContent ).toBe( 'This screen does not save the fields plugins add to this form.' );
	// Order: the Menu table, the note, the plugin output, the submit.
	const order = [ form.querySelector( 'table#menu' ), note, legacy, form.querySelector( 'p.submit' ) ];
	for ( let i = 1; i < order.length; i++ ) {
		expect( order[ i - 1 ].compareDocumentPosition( order[ i ] ) & Node.DOCUMENT_POSITION_FOLLOWING ).toBeTruthy();
	}
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	const [ call ] = api.calls;
	expect( Object.keys( call.payload ) ).not.toContain( 'detached_fixture_option' );
	expect( Object.keys( call.payload ) ).not.toContain( 'legacy' );
} );
