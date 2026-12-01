/** @jest-environment jsdom */
// The Help panel of My Sites. The tab and the sidebar come from the router (WordPress registers
// them for the screen, as wp-admin/my-sites.php adds them); the part shows them as the classic
// panel does: one tab, Overview, and the sidebar.
import { expect, test } from '@jest/globals';
import { openHelp, titles, selected } from '../../helpers/help-tabs.mjs';

const MY_SITES = {
	tabs: [
		{
			id: 'overview',
			title: 'Overview',
			priority: 10,
			content: '<p>This screen shows an individual user all of their sites in this network, and also allows that user to set a primary site. They can use the links under each site to visit either the front end or the dashboard for that site.</p>',
		},
	],
	sidebar: '<p><strong>For more information:</strong></p><p><a href="https://codex.wordpress.org/Dashboard_My_Sites_Screen">Documentation on My Sites</a></p><p><a href="https://wordpress.org/support/forums/">Support forums</a></p>',
};

const open = () => openHelp( null, MY_SITES, { data: {} } );

test( 'one tab, Overview, selected and shown', () => {
	const wrapper = open();
	expect( [ titles( wrapper ), selected( wrapper ) ] ).toEqual( [ [ 'Overview' ], [ 'Overview' ] ] );
	expect( wrapper.find( '#tab-panel-overview' ).attributes( 'hidden' ) ).toBeUndefined();
	expect( wrapper.find( '#tab-panel-overview' ).text() ).toContain( 'This screen shows an individual user all of their sites in this network' );
} );

test( 'the sidebar links to the documentation on My Sites and the forums', () => {
	const wrapper = open();
	expect( wrapper.findAll( '.contextual-help-sidebar a' ).map( ( link ) => [ link.text(), link.attributes( 'href' ) ] ) ).toEqual( [
		[ 'Documentation on My Sites', 'https://codex.wordpress.org/Dashboard_My_Sites_Screen' ],
		[ 'Support forums', 'https://wordpress.org/support/forums/' ],
	] );
} );
