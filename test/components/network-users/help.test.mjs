/** @jest-environment jsdom */
// The Help panel of the network Users list and its delete confirmation. The tab comes from the
// router (WordPress registers it for the screen in the network context,
// wp-admin/network/users.php:216-234): Overview, with the Network Users documentation and the
// Multisite forum in the sidebar.
import { expect, test } from '@jest/globals';
import { openHelp, titles, selected, flat } from '../../helpers/help-tabs.mjs';

const HELP = {
	tabs: [
		{
			id: 'overview',
			title: 'Overview',
			priority: 10,
			content: '<p>This table shows all users across the network and the sites to which they are assigned.</p>' +
				'<p>Hover over any user on the list to make the edit links appear. The Edit link on the left will take you to their Edit User profile page; the Edit link on the right by any site name goes to an Edit Site screen for that site.</p>' +
				'<p>You can also go to the user&#8217;s profile page by clicking on the individual username.</p>' +
				'<p>You can sort the table by clicking on any of the table headings.</p>' +
				'<p>The bulk action will permanently delete selected users, or mark/unmark those selected as spam. Spam users will have posts removed and will be unable to sign up again with the same email addresses.</p>' +
				'<p>You can make an existing user an additional super admin by going to the Edit User profile page and checking the box to grant that privilege.</p>',
		},
	],
	sidebar: '<p><strong>For more information:</strong></p><p><a href="https://codex.wordpress.org/Network_Admin_Users_Screen">Documentation on Network Users</a></p><p><a href="https://wordpress.org/support/forum/multisite/">Support forums</a></p>',
};

test( 'Overview and the sidebar: one tab, shown, with its six paragraphs and the Network Users documentation', () => {
	const wrapper = openHelp( null, HELP, { data: {} } );
	expect( titles( wrapper ) ).toEqual( [ 'Overview' ] );
	expect( selected( wrapper ) ).toEqual( [ 'Overview' ] );
	expect( wrapper.findAll( '#tab-panel-overview p' ) ).toHaveLength( 6 );
	expect( flat( wrapper.find( '#tab-panel-overview p' ) ) ).toBe( 'This table shows all users across the network and the sites to which they are assigned.' );
	expect( flat( wrapper.findAll( '#tab-panel-overview p' )[ 2 ] ) ).toBe( 'You can also go to the user’s profile page by clicking on the individual username.' );
	expect( wrapper.findAll( '.contextual-help-sidebar a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'Documentation on Network Users', 'https://codex.wordpress.org/Network_Admin_Users_Screen' ],
		[ 'Support forums', 'https://wordpress.org/support/forum/multisite/' ],
	] );
} );
