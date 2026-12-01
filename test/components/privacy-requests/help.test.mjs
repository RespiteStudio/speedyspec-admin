/** @jest-environment jsdom */
// The Help panel of the request pages. The tabs come from the router (WordPress registers them for
// each screen, wp-admin/export-personal-data.php:19-64, erase-personal-data.php:19-64): Overview,
// Default Data and Plugin Data, with the screen's documentation in the sidebar. The Plugin Data
// tab's link to the Privacy Policy Guide is relative to the admin. The page adds no help of its own.
import { expect, test } from '@jest/globals';
import { flushPromises } from '../../helpers/mount.mjs';
import { openHelp, titles, selected, flat } from '../../helpers/help-tabs.mjs';
import * as page from '../../../site/components/core/privacy-requests.js';

const tab = ( id, title, content ) => ( { id, title, content, priority: 10 } );
const EXPORT_HELP = {
	tabs: [
		tab( 'overview', 'Overview', '<p>This screen is where you manage requests for an export of personal data.</p><p>Privacy Laws around the world require businesses and online services to provide an export of some of the data they collect about an individual, and to deliver that export on request.</p><p>The tool associates data stored in WordPress with a supplied email address, including profile data and comments.</p><p><strong>Note: Since this tool only gathers data from WordPress and participating plugins, you may need to do more to comply with export requests.</strong></p>' ),
		tab( 'default-data', 'Default Data', '<p>WordPress collects (but <em>never</em> publishes) a limited amount of data from registered users who have logged in to the site.</p>' ),
		tab( 'plugin-data', 'Plugin Data', '<p>Many plugins may collect or store personal data either in the WordPress database or remotely. Any Export Personal Data request should include data from plugins as well.</p><p>If you are not sure, check the plugin documentation or contact the plugin author to see if the plugin collects data and if it supports the Data Exporter tool. This information may be available in the <a href="options-privacy.php?tab=policyguide">Privacy Policy Guide</a>.</p><p>If you are a plugin author, you can learn more about <a href="https://developer.wordpress.org/plugins/privacy/adding-the-personal-data-exporter-to-your-plugin/">how to add the Personal Data Exporter to a plugin</a>.</p>' ),
	],
	sidebar: '<p><strong>For more information:</strong></p><p><a href="https://wordpress.org/documentation/article/tools-export-personal-data-screen/">Documentation on Export Personal Data</a></p><p><a href="https://wordpress.org/support/forums/">Support forums</a></p>',
};

test( 'help: the page adds no tabs of its own', () => {
	expect( page.help ).toBeUndefined();
} );

test( 'help: the three tabs, Overview selected first, Plugin Data on click', async () => {
	const wrapper = openHelp( null, EXPORT_HELP, { data: {} } );
	const first = [ titles( wrapper ), selected( wrapper ) ];
	await wrapper.findAll( '[role="tab"]' )[ 2 ].trigger( 'click' );
	await flushPromises();
	expect( [ ...first, selected( wrapper ), flat( wrapper.find( '#tab-panel-plugin-data p' ) ) ] ).toEqual( [
		[ 'Overview', 'Default Data', 'Plugin Data' ],
		[ 'Overview' ],
		[ 'Plugin Data' ],
		'Many plugins may collect or store personal data either in the WordPress database or remotely. Any Export Personal Data request should include data from plugins as well.',
	] );
} );

test( 'help: the Plugin Data tab\'s guide link is the admin\'s Policy Guide tab', () => {
	const wrapper = openHelp( null, EXPORT_HELP, { data: {} } );
	expect( wrapper.findAll( '#tab-panel-plugin-data a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'Privacy Policy Guide', 'options-privacy.php?tab=policyguide' ],
		[ 'how to add the Personal Data Exporter to a plugin', 'https://developer.wordpress.org/plugins/privacy/adding-the-personal-data-exporter-to-your-plugin/' ],
	] );
} );

test( 'help: the sidebar\'s documentation and support links', () => {
	const wrapper = openHelp( null, EXPORT_HELP, { data: {} } );
	expect( wrapper.findAll( '.contextual-help-sidebar a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ) ] ) ).toEqual( [
		[ 'Documentation on Export Personal Data', 'https://wordpress.org/documentation/article/tools-export-personal-data-screen/' ],
		[ 'Support forums', 'https://wordpress.org/support/forums/' ],
	] );
} );
