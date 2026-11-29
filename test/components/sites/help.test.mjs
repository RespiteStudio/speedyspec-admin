/** @jest-environment jsdom */
// The Help panel of All Sites and its confirmations. The tab comes from the router (WordPress
// registers it for the screen in the network context, wp-admin/network/sites.php:26-46): Overview,
// with the Site Management documentation and the Multisite forum in the sidebar.
import { expect, test } from '@jest/globals';
import { openHelp, titles, selected, flat } from '../../helpers/help-tabs.mjs';

const HELP = {
	tabs: [
		{
			id: 'overview',
			title: 'Overview',
			priority: 10,
			content: '<p>Add Site takes you to the screen for adding a new site to the network. You can search for a site by Name, ID number, or IP address. Screen Options allows you to choose how many sites to display on one page.</p>' +
				'<p>This is the main table of all sites on this network.</p>' +
				'<p>Hovering over each site reveals seven options (three for the primary site):</p>' +
				'<ul><li>An Edit link to a separate Edit Site screen.</li><li>Dashboard leads to the Dashboard for that site.</li><li>Flag for Deletion, Archive, and Spam which lead to confirmation screens. These actions can be reversed later.</li><li>Delete Permanently which is a permanent action after the confirmation screen.</li><li>Visit to go to the front-end of the live site.</li></ul>',
		},
	],
	sidebar: '<p><strong>For more information:</strong></p><p><a href="https://developer.wordpress.org/advanced-administration/multisite/admin/#network-admin-sites-screen">Documentation on Site Management</a></p><p><a href="https://wordpress.org/support/forum/multisite/">Support forums</a></p>',
};

test( 'Overview and the sidebar: one tab, shown, with the five options and the Site Management documentation', () => {
	const wrapper = openHelp( null, HELP, { data: {} } );
	expect( titles( wrapper ) ).toEqual( [ 'Overview' ] );
	expect( selected( wrapper ) ).toEqual( [ 'Overview' ] );
	expect( wrapper.findAll( '#tab-panel-overview p' ) ).toHaveLength( 3 );
	expect( wrapper.findAll( '#tab-panel-overview li' ) ).toHaveLength( 5 );
	expect( flat( wrapper.find( '#tab-panel-overview li' ) ) ).toBe( 'An Edit link to a separate Edit Site screen.' );
	expect( wrapper.findAll( '.contextual-help-sidebar a' ).map( ( a ) => a.attributes( 'href' ) ) ).toEqual( [
		'https://developer.wordpress.org/advanced-administration/multisite/admin/#network-admin-sites-screen',
		'https://wordpress.org/support/forum/multisite/',
	] );
} );
