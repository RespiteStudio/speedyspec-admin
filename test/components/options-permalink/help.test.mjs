/** @jest-environment jsdom */
// The Help panel of Permalink Settings (options-permalink.php:20-71): Overview, Permalink Settings and Custom Structures,
// and the sidebar, with the Nginx documentation line only when the endpoint says the server is Nginx (`nginxHelp`).
import { expect, test } from '@jest/globals';
import { ref } from 'vue';
import { flushPromises } from '../../helpers/mount.mjs';
import { flat, openHelp, tabs, titles } from '../../helpers/help-tabs.mjs';
import { help } from '../../../site/components/core/options-permalink/help.js';
import { permalinkData } from './data.mjs';

function open( overrides = {} ) {
	const page = { data: permalinkData( overrides ) };
	return openHelp( help, null, page, { framePage: ref( page ) } );
}

const sidebarLinks = ( wrapper ) => wrapper.findAll( '.contextual-help-sidebar a' ).map( ( link ) => [ link.text(), link.attributes( 'href' ) ] );

test( 'three tabs and the sidebar', () => {
	const wrapper = open();
	expect( titles( wrapper ) ).toEqual( [ 'Overview', 'Permalink Settings', 'Custom Structures' ] );
	expect( wrapper.find( '.contextual-help-sidebar strong' ).text() ).toBe( 'For more information:' );
	expect( sidebarLinks( wrapper ) ).toEqual( [
		[ 'Documentation on Permalinks Settings', 'https://wordpress.org/documentation/article/settings-permalinks-screen/' ],
		[ 'Documentation on Using Permalinks', 'https://wordpress.org/documentation/article/customize-permalinks/' ],
		[ 'Support forums', 'https://wordpress.org/support/forums/' ],
	] );
} );

test( 'the Nginx line only with nginxHelp, before the forums', () => {
	const wrapper = open( { nginxHelp: true } );
	expect( sidebarLinks( wrapper ).map( ( [ text ] ) => text ) ).toEqual( [ 'Documentation on Permalinks Settings', 'Documentation on Using Permalinks', 'Documentation on Nginx configuration', 'Support forums' ] );
	const nginx = wrapper.find( '.contextual-help-sidebar a[href="https://developer.wordpress.org/advanced-administration/server/web-server/nginx/"]' );
	expect( flat( wrapper.find( '.contextual-help-sidebar' ) ) ).toContain( 'Documentation on Nginx configuration.' );
	expect( nginx.exists() ).toBe( true );
} );

test( 'the Overview tab', () => {
	const panel = open().find( '[role="tabpanel"]:not([hidden])' );
	expect( flat( panel ) ).toContain( 'and never change — hence the name permalink.' );
	expect( flat( panel ) ).toContain( 'This screen allows you to choose your permalink structure.' );
	expect( flat( panel ) ).toContain( 'You must click the Save Changes button at the bottom of the screen for new settings to take effect.' );
} );

test( 'the Permalink Settings tab, with its code', async () => {
	const wrapper = open();
	await tabs( wrapper )[ 1 ].trigger( 'click' );
	await flushPromises();
	const panel = wrapper.find( '[role="tabpanel"]:not([hidden])' );
	expect( flat( panel ) ).toContain( 'or you can craft your own if you select Custom Structure.' );
	expect( flat( panel ) ).toContain( '(terms surrounded by %) will also appear' );
	expect( panel.findAll( 'code' ).map( ( code ) => code.text() ) ).toEqual( [ '%', '%category%', '%tag%' ] );
} );

test( 'the Custom Structures tab, with its code', async () => {
	const wrapper = open();
	await tabs( wrapper )[ 2 ].trigger( 'click' );
	await flushPromises();
	const panel = wrapper.find( '[role="tabpanel"]:not([hidden])' );
	expect( flat( panel ) ).toContain( 'customize the “category” and “tag” base names' );
	expect( panel.findAll( 'code' ).map( ( code ) => code.text() ) ).toEqual( [ '/topics/uncategorized', '/category/uncategorized' ] );
} );
