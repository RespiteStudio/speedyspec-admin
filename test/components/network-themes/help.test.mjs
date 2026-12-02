/** @jest-environment jsdom */
// The Help panel of the network Themes list. The tabs come from the router (WordPress registers
// them for the screen in the network context, wp-admin/network/themes.php:290-323): Overview, and
// Auto-updates with `update_themes` and theme auto-updates on; the sidebar has the Network Themes
// documentation, Auto-updates' with its tab, and the forums.
import { expect, test } from '@jest/globals';
import { flushPromises } from '../../helpers/mount.mjs';
import { openHelp, titles, selected, flat } from '../../helpers/help-tabs.mjs';

const tab = ( id, title, content, priority = 10 ) => ( { id, title, content, priority } );
const OVERVIEW = tab( 'overview', 'Overview',
	'<p>This screen enables and disables the inclusion of themes available to choose in the Appearance menu for each site. It does not activate or deactivate which theme a site is currently using.</p>' +
	'<p>If the network admin disables a theme that is in use, it can still remain selected on that site. If another theme is chosen, the disabled theme will not appear in the site&#8217;s Appearance > Themes screen.</p>' +
	'<p>Themes can be enabled on a site by site basis by the network admin on the Edit Site screen (which has a Themes tab); get there via the Edit action link on the All Sites screen. Only network admins are able to install or edit themes.</p>' );
const AUTO_UPDATES = tab( 'plugins-themes-auto-updates', 'Auto-updates',
	'<p>Auto-updates can be enabled or disabled for each individual theme. Themes with auto-updates enabled will display the estimated date of the next auto-update. Auto-updates depends on the WP-Cron task scheduling system.</p>' +
	'<p>Please note: Third-party themes and plugins, or custom code, may override WordPress scheduling.</p>' );
const SIDEBAR = ( auto = true ) => '<p><strong>For more information:</strong></p><p><a href="https://codex.wordpress.org/Network_Admin_Themes_Screen">Documentation on Network Themes</a></p>' +
	( auto ? '<p><a href="https://wordpress.org/documentation/article/plugins-themes-auto-updates/">Documentation on Auto-updates</a></p>' : '' ) +
	'<p><a href="https://wordpress.org/support/forums/">Support forums</a></p>';

test( 'Overview and Auto-updates, Overview shown first with its three paragraphs, and the sidebar\'s three links', async () => {
	const wrapper = openHelp( null, { tabs: [ OVERVIEW, AUTO_UPDATES ], sidebar: SIDEBAR() }, { data: {} } );
	expect( titles( wrapper ) ).toEqual( [ 'Overview', 'Auto-updates' ] );
	expect( selected( wrapper ) ).toEqual( [ 'Overview' ] );
	expect( wrapper.findAll( '#tab-panel-overview p' ) ).toHaveLength( 3 );
	expect( flat( wrapper.findAll( '#tab-panel-overview p' )[ 1 ] ) ).toBe( 'If the network admin disables a theme that is in use, it can still remain selected on that site. If another theme is chosen, the disabled theme will not appear in the site’s Appearance > Themes screen.' );
	await wrapper.findAll( '[role="tab"]' )[ 1 ].trigger( 'click' );
	await flushPromises();
	expect( selected( wrapper ) ).toEqual( [ 'Auto-updates' ] );
	expect( wrapper.findAll( '.contextual-help-sidebar a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'Documentation on Network Themes', 'https://codex.wordpress.org/Network_Admin_Themes_Screen' ],
		[ 'Documentation on Auto-updates', 'https://wordpress.org/documentation/article/plugins-themes-auto-updates/' ],
		[ 'Support forums', 'https://wordpress.org/support/forums/' ],
	] );
} );

test( 'theme auto-updates off: Overview only, and no Auto-updates link in the sidebar', () => {
	const wrapper = openHelp( null, { tabs: [ OVERVIEW ], sidebar: SIDEBAR( false ) }, { data: {} } );
	expect( titles( wrapper ) ).toEqual( [ 'Overview' ] );
	expect( wrapper.findAll( '.contextual-help-sidebar a' ).map( ( a ) => a.text() ) ).toEqual( [ 'Documentation on Network Themes', 'Support forums' ] );
} );
