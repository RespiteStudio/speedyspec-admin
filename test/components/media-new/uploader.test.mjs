/** @jest-environment jsdom */
// Upload New Media's form (media_upload_form()): the page from its data, the multi-file uploader
// (Select Files, the drop area, the queue run one file at a time through `media/upload`), the
// browser uploader (Upload, then the Media list), the six upload UI hooks through LegacyHtml, and
// the device and quota states.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { UPLOAD, apiError, choose, deferred, file, loadContracts, mediaItem, mediaNewData, mountMediaNew, settle, subSizeFatal, uploadFailed, uploadedName } from './data.mjs';

const stopNavigation = ( event ) => event.preventDefault();

beforeEach( async () => {
	document.addEventListener( 'click', stopNavigation );
	document.body.className = '';
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.removeEventListener( 'click', stopNavigation );
	jest.restoreAllMocks();
	resetContracts();
} );

const form = ( wrapper ) => wrapper.find( 'form#file-form' );

test( 'page from data: the form, the multi-file part with Select Files, the browser part, the max size text', async () => {
	const wrapper = await mountMediaNew();
	expect( form( wrapper ).classes() ).toEqual( expect.arrayContaining( [ 'media-upload-form', 'type-form', 'validate' ] ) );
	expect( form( wrapper ).classes() ).not.toContain( 'html-uploader' );
	const multi = wrapper.find( '#plupload-upload-ui' );
	expect( multi.classes() ).toContain( 'drag-drop' );
	expect( multi.find( '#drag-drop-area .drag-drop-info' ).text() ).toBe( 'Drop files to upload' );
	expect( multi.find( '#drag-drop-area .drag-drop-inside' ).findAll( 'p' ).map( ( p ) => p.text() ).slice( 0, 2 ) ).toEqual( [ 'Drop files to upload', 'or' ] );
	const browse = multi.find( '#plupload-browse-button' );
	expect( [ browse.element.tagName, browse.attributes( 'type' ), browse.attributes( 'multiple' ) !== undefined, browse.attributes( 'aria-label' ) ] ).toEqual( [ 'INPUT', 'file', true, 'Select Files' ] );
	expect( multi.find( 'p.upload-flash-bypass' ).text() ).toBe( 'You are using the multi-file uploader. Problems? Try the browser uploader instead.' );
	expect( wrapper.find( '#html-upload-ui' ).isVisible() ).toBe( false );
	expect( wrapper.find( 'p.max-upload-size' ).text() ).toBe( 'Maximum upload file size: 2 MB.' );
	expect( wrapper.find( '#media-items' ).exists() ).toBe( true );
	expect( wrapper.find( 'h1' ).exists() ).toBe( false );
} );

test( 'page from data: the body has media-new-php while it is shown, and the frame the title', async () => {
	const wrapper = await mountMediaNew();
	expect( [ document.body.classList.contains( 'media-new-php' ), wrapper.record.titles ] ).toEqual( [ true, [ 'Upload Media' ] ] );
	wrapper.unmount();
	expect( document.body.classList.contains( 'media-new-php' ) ).toBe( false );
} );

test( 'page from data: Select Files takes one file when multiSelection is false', async () => {
	const wrapper = await mountMediaNew( mediaNewData( { settings: { ...mediaNewData().settings, multiSelection: false } } ) );
	expect( wrapper.find( '#plupload-browse-button' ).attributes( 'multiple' ) ).toBeUndefined();
} );

test( 'page from data: a device that cannot upload shows classic\'s message and no uploader', async () => {
	const wrapper = await mountMediaNew( mediaNewData( { canUpload: false, cannotUploadMarkup: 'The web browser on your device cannot be used to upload files. You may be able to use the <a href="https://apps.wordpress.org/">native app for your device</a> instead.' } ) );
	expect( form( wrapper ).find( 'p' ).text() ).toContain( 'cannot be used to upload files' );
	expect( form( wrapper ).find( 'a' ).attributes( 'href' ) ).toBe( 'https://apps.wordpress.org/' );
	expect( wrapper.find( '#plupload-upload-ui' ).exists() ).toBe( false );
	expect( wrapper.find( 'p.max-upload-size' ).exists() ).toBe( false );
} );

test( 'page from data: over the quota shows upload_ui_over_quota\'s output and no uploader', async () => {
	const wrapper = await mountMediaNew( mediaNewData( { overQuota: true, overQuotaHtml: '<p class="over">Over quota</p>' } ) );
	expect( wrapper.find( '.wp-admin-legacy-html p.over' ).text() ).toBe( 'Over quota' );
	expect( wrapper.find( '#plupload-upload-ui' ).exists() ).toBe( false );
} );

test( 'page from data: a failed page says so', async () => {
	const wrapper = await mountMediaNew( { failed: true } );
	expect( wrapper.find( '.wp-admin-media-new-failed' ).text() ).toBe( 'The Upload New Media page could not be loaded.' );
	expect( form( wrapper ).exists() ).toBe( false );
} );

test( 'hooks: each of the six hooks\' output shows through LegacyHtml, where media_upload_form() prints it', async () => {
	const hooks = Object.fromEntries( [ 'preUpload', 'prePlupload', 'postPlupload', 'preHtml', 'postHtml', 'postUpload' ].map( ( key ) => [ key, `<p class="hooked" data-hook="${ key }">${ key }</p>` ] ) );
	const wrapper = await mountMediaNew( mediaNewData( { hooks } ) );
	await settle();
	const where = ( key ) => wrapper.find( `p.hooked[data-hook="${ key }"]` );
	for ( const key of Object.keys( hooks ) ) {
		expect( where( key ).exists() ).toBe( true );
		expect( where( key ).element.closest( '.wp-admin-legacy-html' ) ).not.toBe( null );
	}
	expect( where( 'prePlupload' ).element.closest( '#plupload-upload-ui' ) ).not.toBe( null );
	expect( where( 'postPlupload' ).element.closest( '#plupload-upload-ui' ) ).not.toBe( null );
	expect( where( 'preHtml' ).element.closest( '#html-upload-ui' ) ).not.toBe( null );
	expect( where( 'postHtml' ).element.closest( '#html-upload-ui' ) ).not.toBe( null );
	// pre-upload-ui before the multi-file part, post-upload-ui after the max size text.
	const order = [ ...form( wrapper ).element.querySelectorAll( 'p.hooked, #plupload-upload-ui, p.max-upload-size' ) ].map( ( node ) => node.dataset.hook || node.id || node.className );
	expect( order ).toEqual( [ 'preUpload', 'plupload-upload-ui', 'prePlupload', 'postPlupload', 'preHtml', 'postHtml', 'max-upload-size', 'postUpload' ] );
} );

test( 'hooks: a hook\'s script runs (LegacyHtml)', async () => {
	globalThis.__mediaNewHook = 0;
	await mountMediaNew( mediaNewData( { hooks: { ...mediaNewData().hooks, postUpload: '<script>window.__mediaNewHook = 1;</script>' } } ) );
	await settle();
	expect( globalThis.__mediaNewHook ).toBe( 1 );
} );

test( 'in order: two chosen files post media/upload one at a time, each with post_id and the params', async () => {
	const first = deferred();
	api.respondWith( async ( method, route, payload ) => ( uploadedName( payload ) === 'a.jpg' ? first.promise : { item: mediaItem( { id: 42, title: 'b', filename: 'b.jpg' } ) } ) );
	const wrapper = await mountMediaNew( mediaNewData( { postId: 9, params: { detached_fixture_param: '1' } } ) );
	await choose( wrapper, [ file( 'a.jpg' ), file( 'b.jpg' ) ] );
	expect( api.calls.map( ( call ) => [ call.method, call.route, uploadedName( call.payload ) ] ) ).toEqual( [ [ 'POST', UPLOAD, 'a.jpg' ] ] );
	expect( [ api.calls[ 0 ].payload.get( 'post_id' ), api.calls[ 0 ].payload.get( 'detached_fixture_param' ) ] ).toEqual( [ '9', '1' ] );
	expect( wrapper.findAll( '#media-items .media-item' ) ).toHaveLength( 2 );
	expect( wrapper.find( '#media-items .media-item .progress .percent' ).text() ).toBe( '0%' );
	first.resolve( { item: mediaItem( { id: 41, title: 'a', filename: 'a.jpg' } ) } );
	await settle();
	expect( api.calls.map( ( call ) => uploadedName( call.payload ) ) ).toEqual( [ 'a.jpg', 'b.jpg' ] );
	expect( wrapper.findAll( '#media-items .media-item .media-list-subtitle' ).map( ( item ) => item.text() ) ).toEqual( [ 'a.jpg', 'b.jpg' ] );
} );

test( 'in order: a refused file does not stop the files after it', async () => {
	api.respondWith( async ( method, route, payload ) => {
		if ( uploadedName( payload ) === 'x.svg' ) {
			throw uploadFailed( 'x.svg', 'Sorry, you are not allowed to upload this file type.' );
		}
		return { item: mediaItem() };
	} );
	const wrapper = await mountMediaNew();
	await choose( wrapper, [ file( 'x.svg', { type: 'image/svg+xml' } ), file( 'test-image.jpg' ) ] );
	expect( api.calls ).toHaveLength( 2 );
	expect( wrapper.find( '#media-items .media-item .error-div' ).text() ).toContain( '“x.svg” has failed to upload.' );
	expect( wrapper.find( '#media-items .media-item .error-div' ).text() ).toContain( 'Sorry, you are not allowed to upload this file type.' );
	expect( wrapper.find( '#media-items .media-item .edit-attachment' ).exists() ).toBe( true );
} );

test( 'refusals: a file over the size limit is an error item and is never posted', async () => {
	const wrapper = await mountMediaNew();
	await choose( wrapper, [ file( 'big.jpg', { size: 3 * 1024 * 1024 } ) ] );
	expect( api.calls ).toEqual( [] );
	expect( wrapper.find( '#media-items .media-item.error p' ).text() ).toBe( 'big.jpg exceeds the maximum upload size for this site.' );
} );

test( 'refusals: a queue-level failure shows in #media-upload-error as a notice', async () => {
	api.respondWith( async () => {
		throw apiError( 'Boom.', 500 );
	} );
	const wrapper = await mountMediaNew();
	await choose( wrapper, [ file( 'a.wav', { type: 'audio/wav' } ) ] );
	expect( wrapper.find( '#media-upload-error .notice.notice-error p' ).text() ).toBe( mediaNewData().labels.plupload.http_error );
} );

test( 'drop: dragover shows drag-over, dragleave hides it, and dropped files upload', async () => {
	api.respondWith( async () => ( { item: mediaItem() } ) );
	const wrapper = await mountMediaNew();
	const area = wrapper.find( '#drag-drop-area' );
	await area.trigger( 'dragover' );
	expect( wrapper.find( '#plupload-upload-ui' ).classes() ).toContain( 'drag-over' );
	await area.trigger( 'dragleave' );
	expect( wrapper.find( '#plupload-upload-ui' ).classes() ).not.toContain( 'drag-over' );
	await area.trigger( 'dragover' );
	await area.trigger( 'drop', { dataTransfer: { files: [ file( 'test-image.jpg' ) ] } } );
	await settle();
	expect( wrapper.find( '#plupload-upload-ui' ).classes() ).not.toContain( 'drag-over' );
	expect( api.calls.map( ( call ) => uploadedName( call.payload ) ) ).toEqual( [ 'test-image.jpg' ] );
	expect( wrapper.find( '#media-items .media-list-title' ).text() ).toBe( 'test-image' );
} );

test( 'drop: dragover is cancelled, so that the browser lets the files drop', async () => {
	const wrapper = await mountMediaNew();
	const event = new Event( 'dragover', { bubbles: true, cancelable: true } );
	wrapper.find( '#drag-drop-area' ).element.dispatchEvent( event );
	expect( event.defaultPrevented ).toBe( true );
} );

test( 'browser: the browser uploader shows when the data says html, with Upload and Cancel', async () => {
	const wrapper = await mountMediaNew( mediaNewData( { uploader: 'html' } ) );
	expect( form( wrapper ).classes() ).toContain( 'html-uploader' );
	expect( wrapper.find( '#plupload-upload-ui' ).isVisible() ).toBe( false );
	const part = wrapper.find( '#html-upload-ui' );
	expect( part.isVisible() ).toBe( true );
	expect( [ part.find( 'label[for="async-upload"]' ).text(), part.find( 'input#async-upload' ).attributes( 'type' ), part.find( '#html-upload' ).element.value, part.find( '#async-upload-wrap a' ).text() ] ).toEqual( [ 'Upload', 'file', 'Upload', 'Cancel' ] );
	expect( part.find( 'p.upload-html-bypass' ).text() ).toBe( 'You are using the browser’s built-in file uploader. The WordPress uploader includes multiple file selection and drag and drop capability. Switch to the multi-file uploader.' );
} );

test( 'browser: Upload posts the file to media/upload and then opens the Media list', async () => {
	api.respondWith( async () => ( { item: mediaItem() } ) );
	const wrapper = await mountMediaNew( mediaNewData( { uploader: 'html', postId: 5 } ) );
	const input = wrapper.find( '#async-upload' );
	Object.defineProperty( input.element, 'files', { value: [ file( 'b.jpg' ) ] } );
	await form( wrapper ).trigger( 'submit' );
	await settle();
	expect( api.calls.map( ( call ) => [ call.route, uploadedName( call.payload ), call.payload.get( 'post_id' ) ] ) ).toEqual( [ [ UPLOAD, 'b.jpg', '5' ] ] );
	expect( wrapper.record.followed ).toEqual( [ { redirect: 'upload.php', location: null } ] );
} );

test( 'browser: a refused Upload says the server\'s reason in a page notice and stays', async () => {
	api.respondWith( async () => {
		throw uploadFailed( 'x.svg', 'Sorry, you are not allowed to upload this file type.' );
	} );
	const wrapper = await mountMediaNew( mediaNewData( { uploader: 'html' } ) );
	Object.defineProperty( wrapper.find( '#async-upload' ).element, 'files', { value: [ file( 'x.svg' ) ] } );
	await form( wrapper ).trigger( 'submit' );
	await settle();
	expect( wrapper.record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'Sorry, you are not allowed to upload this file type.' ] ] );
	expect( wrapper.record.followed ).toEqual( [] );
} );

test( 'browser: Cancel does nothing on this screen', async () => {
	const wrapper = await mountMediaNew( mediaNewData( { uploader: 'html' } ) );
	await wrapper.find( '#async-upload-wrap a' ).trigger( 'click' );
	await settle();
	expect( [ api.calls, wrapper.record.followed, wrapper.record.navigated ] ).toEqual( [ [], [], [] ] );
} );

test( 'retry: an image\'s 500 with X-WP-Upload-Attachment-ID posts post-process five times, then deletes the attachment and says http_error_image', async () => {
	api.respondWith( async ( method, route ) => {
		if ( route === UPLOAD ) {
			throw subSizeFatal( 77 );
		}
		if ( route === 'wp/v2/media/77/post-process' ) {
			throw apiError( 'Still failing.', 500 );
		}
		return {};
	} );
	const wrapper = await mountMediaNew();
	await choose( wrapper, [ file( 'big-image.jpg' ) ] );
	await settle( 20 );
	expect( api.calls.map( ( call ) => [ call.method, call.route ] ) ).toEqual( [
		[ 'POST', UPLOAD ],
		...Array.from( { length: 5 }, () => [ 'POST', 'wp/v2/media/77/post-process' ] ),
		[ 'DELETE', 'wp/v2/media/77?force=true' ],
	] );
	expect( api.calls[ 1 ].payload ).toEqual( { action: 'create-image-subsizes' } );
	expect( wrapper.find( '#media-upload-error .notice-error p' ).text() ).toBe( mediaNewData().labels.plupload.http_error_image );
} );

test( 'retry: a post-process that succeeds shows the attachment as uploaded', async () => {
	api.respondWith( async ( method, route ) => {
		if ( route === UPLOAD ) {
			throw subSizeFatal( 77 );
		}
		return { id: 77, title: { raw: 'big-image', rendered: 'big-image' }, source_url: 'http://localhost/wp-content/uploads/big-image.jpg', media_details: { file: '2026/11/big-image.jpg', sizes: { thumbnail: { source_url: 'http://localhost/wp-content/uploads/big-image-150x150.jpg' } } } };
	} );
	const wrapper = await mountMediaNew();
	await choose( wrapper, [ file( 'big-image.jpg' ) ] );
	await settle( 20 );
	expect( api.calls.map( ( call ) => call.route ) ).toEqual( [ UPLOAD, 'wp/v2/media/77/post-process' ] );
	expect( wrapper.find( '#media-items .media-list-title' ).text() ).toBe( 'big-image' );
	expect( wrapper.find( '#media-items .media-list-subtitle' ).text() ).toBe( 'big-image.jpg' );
	expect( wrapper.find( '#media-upload-error .notice' ).exists() ).toBe( false );
} );
