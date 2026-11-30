/** @jest-environment jsdom */
// The Help panel of Upload New Media. The tab and the sidebar come from the router (WordPress
// registers them for the screen, as wp-admin/media-new.php adds them); the part shows them as the
// classic panel does: one tab, Overview, and the sidebar.
import { expect, test } from '@jest/globals';
import { openHelp, titles, selected } from '../../helpers/help-tabs.mjs';

const MEDIA_NEW = {
	tabs: [
		{
			id: 'overview',
			title: 'Overview',
			priority: 10,
			content: '<p>You can upload media files here without creating a post first. This allows you to upload files to use with posts and pages later and/or to get a web link for a particular file that you can share. There are three options for uploading files:</p><ul><li><strong>Drag and drop</strong> your files into the area below. Multiple files are allowed.</li><li>Clicking <strong>Select Files</strong> opens a navigation window showing you files in your operating system. Selecting <strong>Open</strong> after clicking on the file you want activates a progress bar on the uploader screen.</li><li>Revert to the <strong>Browser Uploader</strong> by clicking the link below the drag and drop box.</li></ul>',
		},
	],
	sidebar: '<p><strong>For more information:</strong></p><p><a href="https://wordpress.org/documentation/article/media-add-new-screen/">Documentation on Uploading Media Files</a></p><p><a href="https://wordpress.org/support/forums/">Support forums</a></p>',
};

const open = () => openHelp( null, MEDIA_NEW, { data: {} } );

test( 'one tab, Overview, selected and shown', () => {
	const wrapper = open();
	expect( [ titles( wrapper ), selected( wrapper ) ] ).toEqual( [ [ 'Overview' ], [ 'Overview' ] ] );
	expect( wrapper.find( '#tab-panel-overview' ).attributes( 'hidden' ) ).toBeUndefined();
	expect( wrapper.find( '#tab-panel-overview' ).text() ).toContain( 'Revert to the Browser Uploader by clicking the link below the drag and drop box.' );
	expect( wrapper.find( '#tab-panel-overview li strong' ).text() ).toBe( 'Drag and drop' );
} );

test( 'the sidebar links to the Uploading Media Files documentation and the forums', () => {
	const wrapper = open();
	expect( wrapper.findAll( '.contextual-help-sidebar a' ).map( ( link ) => [ link.text(), link.attributes( 'href' ) ] ) ).toEqual( [
		[ 'Documentation on Uploading Media Files', 'https://wordpress.org/documentation/article/media-add-new-screen/' ],
		[ 'Support forums', 'https://wordpress.org/support/forums/' ],
	] );
} );

test( 'the Help button opens the panel and reports aria-expanded', async () => {
	const wrapper = open();
	const button = wrapper.find( '#contextual-help-link' );
	expect( button.attributes( 'aria-expanded' ) ).toBe( 'false' );
	await button.trigger( 'click' );
	expect( button.attributes( 'aria-expanded' ) ).toBe( 'true' );
	expect( wrapper.find( '#screen-meta' ).attributes( 'hidden' ) ).toBeUndefined();
} );
