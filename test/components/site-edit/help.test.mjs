/** @jest-environment jsdom */
// The Help panel of Edit Site's Info and Settings. The tab comes from the router (WordPress
// registers get_site_screen_help_tab_args() and its sidebar for both, wp-includes/admin/ms.php
// :1191-1221): Overview, with its five paragraphs, and the Site Management documentation and the
// Multisite forum in the sidebar.
import { expect, test } from '@jest/globals';
import { openHelp, titles, selected, flat } from '../../helpers/help-tabs.mjs';

const HELP = {
	tabs: [
		{
			id: 'overview',
			title: 'Overview',
			priority: 10,
			content: '<p>The menu is for editing information specific to individual sites, particularly if the admin area of a site is unavailable.</p>' +
				'<p><strong>Info</strong> &mdash; The site URL is rarely edited as this can cause the site to not work properly. The Registered date and Last Updated date are displayed. Network admins can mark a site as archived, spam, deleted and mature, to remove from public listings or disable.</p>' +
				'<p><strong>Users</strong> &mdash; This displays the users associated with this site. You can also change their role, reset their password, or remove them from the site. Removing the user from the site does not remove the user from the network.</p>' +
				'<p><strong>Themes</strong> &mdash; This area shows themes that are not already enabled across the network. Enabling a theme in this menu makes it accessible to this site. It does not activate the theme, but allows it to show in the site&#8217;s Appearance menu. To enable a theme for the entire network, see the <a href="http://localhost:8891/wp-admin/network/themes.php">Network Themes</a> screen.</p>' +
				'<p><strong>Settings</strong> &mdash; This page shows a list of all settings associated with this site. Some are created by WordPress and others are created by plugins you activate. Note that some fields are grayed out and say Serialized Data. You cannot modify these values due to the way the setting is stored in the database.</p>',
		},
	],
	sidebar: '<p><strong>For more information:</strong></p><p><a href="https://developer.wordpress.org/advanced-administration/multisite/admin/#network-admin-sites-screen">Documentation on Site Management</a></p><p><a href="https://wordpress.org/support/forum/multisite/">Support forums</a></p>',
};

test( 'Overview and the sidebar: one tab, shown, its five paragraphs with Network Themes linked, and the Site Management documentation', () => {
	const wrapper = openHelp( null, HELP, { data: {} } );
	expect( titles( wrapper ) ).toEqual( [ 'Overview' ] );
	expect( selected( wrapper ) ).toEqual( [ 'Overview' ] );
	const paragraphs = wrapper.findAll( '#tab-panel-overview p' );
	expect( paragraphs ).toHaveLength( 5 );
	expect( flat( paragraphs[ 1 ] ) ).toMatch( /^Info — The site URL is rarely edited/ );
	expect( paragraphs.map( ( p ) => p.find( 'strong' ).exists() ? p.find( 'strong' ).text() : null ) ).toEqual( [ null, 'Info', 'Users', 'Themes', 'Settings' ] );
	expect( paragraphs[ 3 ].find( 'a' ).text() ).toBe( 'Network Themes' );
	expect( wrapper.findAll( '.contextual-help-sidebar a' ).map( ( a ) => a.attributes( 'href' ) ) ).toEqual( [
		'https://developer.wordpress.org/advanced-administration/multisite/admin/#network-admin-sites-screen',
		'https://wordpress.org/support/forum/multisite/',
	] );
} );
