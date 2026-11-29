/** @jest-environment jsdom */
// The Help panel of Add Site. The tab comes from the router (WordPress registers it for the screen
// in the network context, wp-admin/network/site-new.php:20-34): Overview, with the Site Management
// documentation and the Multisite forum in the sidebar.
import { expect, test } from '@jest/globals';
import { openHelp, titles, selected, flat } from '../../helpers/help-tabs.mjs';

const HELP = {
	tabs: [
		{
			id: 'overview',
			title: 'Overview',
			priority: 10,
			content: '<p>This screen is for Super Admins to add new sites to the network. This is not affected by the registration settings.</p>' +
				'<p>If the admin email for the new site does not exist in the database, a new user will also be created.</p>',
		},
	],
	sidebar: '<p><strong>For more information:</strong></p><p><a href="https://developer.wordpress.org/advanced-administration/multisite/admin/#network-admin-sites-screen">Documentation on Site Management</a></p><p><a href="https://wordpress.org/support/forum/multisite/">Support forums</a></p>',
};

test( 'Overview and the sidebar: one tab, shown, with its two paragraphs and the Site Management documentation', () => {
	const wrapper = openHelp( null, HELP, { data: {} } );
	expect( titles( wrapper ) ).toEqual( [ 'Overview' ] );
	expect( selected( wrapper ) ).toEqual( [ 'Overview' ] );
	const paragraphs = wrapper.findAll( '#tab-panel-overview p' );
	expect( paragraphs.map( flat ) ).toEqual( [
		'This screen is for Super Admins to add new sites to the network. This is not affected by the registration settings.',
		'If the admin email for the new site does not exist in the database, a new user will also be created.',
	] );
	expect( wrapper.findAll( '.contextual-help-sidebar a' ).map( ( a ) => a.attributes( 'href' ) ) ).toEqual( [
		'https://developer.wordpress.org/advanced-administration/multisite/admin/#network-admin-sites-screen',
		'https://wordpress.org/support/forum/multisite/',
	] );
} );
