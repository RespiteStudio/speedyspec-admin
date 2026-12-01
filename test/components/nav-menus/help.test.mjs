/** @jest-environment jsdom */
// The Help panel of Menus (M15). The tabs come from the router (WordPress registers classic's
// help for nav-menus.php and for its Manage Locations tab): Overview, Menu Management and Editing
// Menus with the sidebar on Edit Menus; Overview alone on Manage Locations. The page adds no help
// of its own.
import { expect, test } from '@jest/globals';
import { flat, openHelp, selected, titles } from '../../helpers/help-tabs.mjs';
import * as page from '../../../site/components/core/nav-menus.js';

const OVERVIEW = { id: 'overview', title: 'Overview', priority: 10, content: '<p>This screen is used for managing your navigation menus.</p><p>From this screen you can:</p><ul><li>Create, edit, and delete menus</li><li>Add, organize, and modify individual menu items</li></ul>' };
const MANAGEMENT = { id: 'menu-management', title: 'Menu Management', priority: 10, content: '<p>The menu management box at the top of the screen is used to control which menu is opened in the editor below.</p>' };
const EDITING = { id: 'editing-menus', title: 'Editing Menus', priority: 10, content: '<p>Each navigation menu may contain a mix of links to pages, categories, custom URLs or other content types.</p>' };
const LOCATIONS = { id: 'locations-overview', title: 'Overview', priority: 10, content: '<p>This screen is used for globally assigning menus to locations defined by your theme.</p>' };
const SIDEBAR = '<p><strong>For more information:</strong></p><p><a href="https://wordpress.org/documentation/article/appearance-menus-screen/">Documentation on Menus</a></p><p><a href="https://wordpress.org/support/forums/">Support forums</a></p>';

test( 'help: the page adds no tabs of its own', () => {
	expect( page.help ).toBeUndefined();
} );

test( 'help: Edit Menus has the three tabs, the first selected, and the sidebar', () => {
	const wrapper = openHelp( null, { tabs: [ OVERVIEW, MANAGEMENT, EDITING ], sidebar: SIDEBAR }, { data: {} } );
	expect( [ titles( wrapper ), selected( wrapper ), flat( wrapper.find( '#tab-panel-overview' ) ), wrapper.findAll( '.contextual-help-sidebar a' ).map( ( a ) => a.text() ) ] ).toEqual( [
		[ 'Overview', 'Menu Management', 'Editing Menus' ],
		[ 'Overview' ],
		expect.stringContaining( 'This screen is used for managing your navigation menus.' ),
		[ 'Documentation on Menus', 'Support forums' ],
	] );
} );

test( 'help: Manage Locations has its Overview', () => {
	const wrapper = openHelp( null, { tabs: [ LOCATIONS ], sidebar: SIDEBAR }, { data: {} } );
	expect( [ titles( wrapper ), flat( wrapper.find( '#tab-panel-locations-overview' ) ) ] ).toEqual( [ [ 'Overview' ], expect.stringContaining( 'globally assigning menus' ) ] );
} );
