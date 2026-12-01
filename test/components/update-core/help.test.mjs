/** @jest-environment jsdom */
// The Help panel of WordPress Updates. The tabs come from the router (WordPress registers them for
// the screen, wp-admin/update-core.php): Overview, How to Update, Auto-updates and Restore Plugin or
// Theme, with the documentation in the sidebar; without plugin and theme auto-updates the
// Auto-updates tab and its sidebar link are not registered. The page exports no help of its own.
import { expect, test } from '@jest/globals';
import * as page from '../../../site/components/core/update-core.js';
import { flushPromises } from '../../helpers/mount.mjs';
import { openHelp, titles, selected, flat } from '../../helpers/help-tabs.mjs';

const tab = ( id, title, content, priority = 10 ) => ( { id, title, content, priority } );
const OVERVIEW = tab( 'overview', 'Overview', '<p>On this screen, you can update to the latest version of WordPress, as well as update your themes, plugins, and translations.</p><p>If an update is available, you&#8127;ll see a notification appear in the Toolbar and navigation menu. Keeping your site updated is important for security. It also makes the internet a safer place for you and your readers.</p>' );
const HOWTO = tab( 'how-to-update', 'How to Update', '<p><strong>WordPress</strong> &mdash; Updating your WordPress installation is a simple one-click procedure: just <strong>click on the &#8220;Update now&#8221; button</strong> when you are notified that a new version is available. In most cases, WordPress will automatically apply maintenance and security updates in the background for you.</p><p><strong>Themes and Plugins</strong> &mdash; To update individual themes or plugins from this screen, use the checkboxes to make your selection, then <strong>click on the appropriate &#8220;Update&#8221; button</strong>. To update all of your themes or plugins at once, you can check the box at the top of the section to select all before clicking the update button.</p>' );
const AUTO = tab( 'plugins-themes-auto-updates', 'Auto-updates', '<p>Auto-updates can be enabled or disabled for WordPress major versions and for each individual theme or plugin. Themes or plugins with auto-updates enabled will display the estimated date of the next auto-update. Auto-updates depends on the WP-Cron task scheduling system.</p><p>Please note: Third-party themes and plugins, or custom code, may override WordPress scheduling.</p>' );
const ROLLBACK = tab( 'rollback-plugins-themes', 'Restore Plugin or Theme', '<p>This feature will create a temporary backup of a plugin or theme before it is upgraded. This backup is used to restore the plugin or theme back to its previous state if there is an error during the update process.</p><p>On systems with fewer resources, this may lead to server timeouts or resource limits being reached. If you encounter an issue during the update process, please create a support forum topic and reference <strong>Rollback</strong> in the issue title.</p>' );
const SIDEBAR = ( auto ) => '<p><strong>For more information:</strong></p><p><a href="https://wordpress.org/documentation/article/dashboard-updates-screen/">Documentation on Updating WordPress</a></p>' +
	( auto ? '<p><a href="https://wordpress.org/documentation/article/plugins-themes-auto-updates/">Documentation on Auto-updates</a></p>' : '' ) +
	'<p><a href="https://wordpress.org/support/forums/">Support forums</a></p><p><a href="https://developer.wordpress.org/advanced-administration/wordpress/common-errors/">Common Errors</a></p>';

test( 'help: the four tabs, Overview first, Restore Plugin or Theme on click, and the sidebar', async () => {
	expect( page.help ).toBeUndefined();
	const wrapper = openHelp( null, { tabs: [ OVERVIEW, HOWTO, AUTO, ROLLBACK ], sidebar: SIDEBAR( true ) }, { data: {} } );
	expect( titles( wrapper ) ).toEqual( [ 'Overview', 'How to Update', 'Auto-updates', 'Restore Plugin or Theme' ] );
	expect( selected( wrapper ) ).toEqual( [ 'Overview' ] );
	expect( flat( wrapper.find( '#tab-panel-overview' ) ) ).toContain( 'On this screen, you can update to the latest version of WordPress' );
	await wrapper.findAll( '[role="tab"]' )[ 3 ].trigger( 'click' );
	await flushPromises();
	expect( selected( wrapper ) ).toEqual( [ 'Restore Plugin or Theme' ] );
	expect( flat( wrapper.find( '#tab-panel-rollback-plugins-themes' ) ) ).toContain( 'reference Rollback in the issue title.' );
	expect( wrapper.findAll( '.contextual-help-sidebar a' ).map( ( a ) => a.text() ) ).toEqual( [
		'Documentation on Updating WordPress',
		'Documentation on Auto-updates',
		'Support forums',
		'Common Errors',
	] );
} );

test( 'help: without plugin and theme auto-updates, no Auto-updates tab and no Auto-updates documentation', () => {
	const wrapper = openHelp( null, { tabs: [ OVERVIEW, HOWTO, ROLLBACK ], sidebar: SIDEBAR( false ) }, { data: {} } );
	expect( titles( wrapper ) ).toEqual( [ 'Overview', 'How to Update', 'Restore Plugin or Theme' ] );
	expect( wrapper.findAll( '.contextual-help-sidebar a' ).map( ( a ) => a.text() ) ).not.toContain( 'Documentation on Auto-updates' );
} );
