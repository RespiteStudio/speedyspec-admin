// The file queue of Upload New Media (media-new/queue.js), pure: what handlers.js refuses before
// an upload (FilesAdded, uploadSizeError()), the order the files upload in (plupload's queue), how
// an answer settles an item (uploadSuccess(), the error-div of async-upload.php, uploadError()),
// the sub-size retry (tryAgain(): five tries, then the cleanup) and the texts (pluploadL10n).
import { expect, test } from '@jest/globals';
import { MAX_TRIES, dismiss, emptyQueue, enqueue, errorText, nextQueued, progress, retry, settle, start } from '../../../site/components/core/media-new/queue.js';
import { MB, apiError, labels, mediaItem, settings, subSizeFatal, uploadFailed } from './data.mjs';

const f = ( name, type = 'image/jpeg', size = 1000 ) => ( { name, type, size } );
const added = ( files, over = {} ) => enqueue( emptyQueue(), files, settings( over ), labels() );
const shape = ( state ) => state.items.map( ( item ) => [ item.name, item.status ] );

test( 'in order: chosen files queue in order, and upload one at a time in that order', () => {
	let state = added( [ f( 'a.jpg' ), f( 'b.jpg' ), f( 'c.jpg' ) ] );
	expect( shape( state ) ).toEqual( [ [ 'a.jpg', 'queued' ], [ 'b.jpg', 'queued' ], [ 'c.jpg', 'queued' ] ] );
	const first = nextQueued( state );
	state = start( state, first );
	expect( state.items[ 0 ] ).toMatchObject( { status: 'uploading', percent: 0 } );
	// The next one waits for the first.
	expect( nextQueued( state ) ).toBe( null );
	state = settle( state, first, { item: mediaItem() }, labels() );
	expect( nextQueued( state ) ).toBe( state.items[ 1 ].id );
} );

test( 'in order: files added later queue after the ones before, with new ids', () => {
	let state = added( [ f( 'a.jpg' ) ] );
	state = enqueue( state, [ f( 'b.jpg' ) ], settings(), labels() );
	expect( shape( state ) ).toEqual( [ [ 'a.jpg', 'queued' ], [ 'b.jpg', 'queued' ] ] );
	expect( new Set( state.items.map( ( item ) => item.id ) ).size ).toBe( 2 );
} );

test( 'progress sets the item\'s percent, kept between 0 and 100', () => {
	let state = added( [ f( 'a.jpg' ) ] );
	const id = nextQueued( state );
	state = start( state, id );
	expect( progress( state, id, 40 ).items[ 0 ].percent ).toBe( 40 );
	expect( progress( state, id, 140 ).items[ 0 ].percent ).toBe( 100 );
	expect( progress( state, id, -3 ).items[ 0 ].percent ).toBe( 0 );
} );

test( 'refusals: a file over maxFileSize is an error item with file_exceeds_size_limit, and is not uploaded', () => {
	const state = added( [ f( 'big.jpg', 'image/jpeg', 3 * MB ), f( 'ok.jpg' ) ] );
	expect( state.items[ 0 ] ).toMatchObject( { name: 'big.jpg', status: 'refused', message: 'big.jpg exceeds the maximum upload size for this site.' } );
	expect( nextQueued( state ) ).toBe( state.items[ 1 ].id );
} );

test( 'refusals: a file of exactly maxFileSize is uploaded; a zero maxFileSize refuses nothing', () => {
	expect( shape( added( [ f( 'edge.jpg', 'image/jpeg', 2 * MB ) ] ) ) ).toEqual( [ [ 'edge.jpg', 'queued' ] ] );
	expect( shape( added( [ f( 'any.jpg', 'image/jpeg', 30 * MB ) ], { maxFileSize: 0 } ) ) ).toEqual( [ [ 'any.jpg', 'queued' ] ] );
} );

test( 'refusals: WebP and AVIF are refused with noneditable_image when the settings say so, and dropped', () => {
	const state = added( [ f( 'a.webp', 'image/webp' ), f( 'b.avif', 'image/avif' ), f( 'c.jpg' ) ], { webpError: true, avifError: true } );
	expect( shape( state ) ).toEqual( [ [ 'c.jpg', 'queued' ] ] );
	expect( state.notice ).toBe( labels().plupload.noneditable_image );
} );

test( 'refusals: WebP and AVIF upload when the server can edit them', () => {
	expect( shape( added( [ f( 'a.webp', 'image/webp' ), f( 'b.avif', 'image/avif' ) ] ) ) ).toEqual( [ [ 'a.webp', 'queued' ], [ 'b.avif', 'queued' ] ] );
} );

test( 'refusals: HEIC is warned about with unsupported_image and still uploaded', () => {
	const state = added( [ f( 'a.heic', 'image/heic' ) ], { heicError: true } );
	expect( [ shape( state ), state.notice ] ).toEqual( [ [ [ 'a.heic', 'queued' ] ], labels().plupload.unsupported_image ] );
} );

test( 'refusals: adding files clears the notice of the files before, as FilesAdded empties #media-upload-error', () => {
	let state = added( [ f( 'a.webp', 'image/webp' ) ], { webpError: true } );
	state = enqueue( state, [ f( 'b.jpg' ) ], settings( { webpError: true } ), labels() );
	expect( state.notice ).toBe( null );
} );

test( 'refusals: an upload_failed answer is an error item with its message and the server\'s reason', () => {
	let state = added( [ f( 'x.svg', 'image/svg+xml' ) ] );
	const id = nextQueued( state );
	state = settle( start( state, id ), id, { error: uploadFailed( 'x.svg', 'Sorry, you are not allowed to upload this file type.' ) }, labels() );
	expect( state.items[ 0 ] ).toMatchObject( { status: 'error', message: '“x.svg” has failed to upload.', detail: 'Sorry, you are not allowed to upload this file type.' } );
} );

test( 'refusals: another refused answer with a message is said the same way, with the file\'s name', () => {
	let state = added( [ f( 'a.wav', 'audio/wav' ) ] );
	const id = nextQueued( state );
	state = settle( start( state, id ), id, { error: apiError( 'Fixture failure.', 400 ) }, labels() );
	expect( state.items[ 0 ] ).toMatchObject( { status: 'error', message: '“a.wav” has failed to upload.', detail: 'Fixture failure.' } );
} );

test( 'refusals: a 5xx of a file that is not an image says http_error, as plupload\'s HTTP_ERROR', () => {
	let state = added( [ f( 'a.wav', 'audio/wav' ) ] );
	const id = nextQueued( state );
	state = settle( start( state, id ), id, { error: apiError( 'Fixture failure.', 500 ) }, labels() );
	expect( [ state.items[ 0 ].status, state.notice ] ).toEqual( [ 'failed', labels().plupload.http_error ] );
	expect( nextQueued( state ) ).toBe( null );
} );

test( 'refusals: WordPress unreachable says io_error', () => {
	let state = added( [ f( 'a.jpg' ) ] );
	const id = nextQueued( state );
	state = settle( start( state, id ), id, { error: apiError( '', 0, 'admin_upstream_unreachable' ) }, labels() );
	expect( [ state.items[ 0 ].status, state.notice ] ).toEqual( [ 'failed', labels().plupload.io_error ] );
} );

test( 'retry: an image\'s 5xx with X-WP-Upload-Attachment-ID waits for the post-processing retry', () => {
	let state = added( [ f( 'a.jpg' ) ] );
	const id = nextQueued( state );
	state = settle( start( state, id ), id, { error: subSizeFatal( 77 ) }, labels() );
	expect( state.items[ 0 ] ).toMatchObject( { status: 'retrying', attachmentId: 77, tries: 0 } );
} );

test( 'retry: an image\'s 5xx without the header says http_error_image', () => {
	let state = added( [ f( 'a.jpg' ) ] );
	const id = nextQueued( state );
	state = settle( start( state, id ), id, { error: apiError( 'Boom.', 500 ) }, labels() );
	expect( [ state.items[ 0 ].status, state.notice ] ).toEqual( [ 'failed', labels().plupload.http_error_image ] );
} );

test( 'retry: post-process runs five times, then the cleanup and http_error_image, as handlers.js', () => {
	let state = added( [ f( 'a.jpg' ) ] );
	const id = nextQueued( state );
	state = settle( start( state, id ), id, { error: subSizeFatal( 77 ) }, labels() );
	const actions = [];
	for ( let i = 0; i < 7; i++ ) {
		const answer = retry( state, id, labels() );
		state = answer.state;
		actions.push( answer.action );
		if ( answer.action === 'cleanup' ) {
			break;
		}
	}
	expect( MAX_TRIES ).toBe( 5 );
	expect( actions ).toEqual( [ 'post-process', 'post-process', 'post-process', 'post-process', 'post-process', 'cleanup' ] );
	expect( [ state.items[ 0 ].status, state.notice ] ).toEqual( [ 'failed', labels().plupload.http_error_image ] );
} );

test( 'retry: a successful post-processing settles the item as done', () => {
	let state = added( [ f( 'a.jpg' ) ] );
	const id = nextQueued( state );
	state = settle( start( state, id ), id, { error: subSizeFatal( 77 ) }, labels() );
	state = retry( state, id, labels() ).state;
	state = settle( state, id, { item: mediaItem( { id: 77 } ) }, labels() );
	expect( state.items[ 0 ] ).toMatchObject( { status: 'done', item: { id: 77 } } );
} );

test( 'retry: a refused post-processing says its message, or http_error_image', () => {
	let state = added( [ f( 'a.jpg' ) ] );
	const id = nextQueued( state );
	state = settle( start( state, id ), id, { error: subSizeFatal( 77 ) }, labels() );
	state = retry( state, id, labels() ).state;
	const said = settle( state, id, { error: apiError( 'Sorry, you are not allowed.', 403 ), retried: true }, labels() );
	expect( [ said.items[ 0 ].status, said.notice ] ).toEqual( [ 'failed', 'Sorry, you are not allowed.' ] );
	const silent = settle( state, id, { error: apiError( '', 400 ), retried: true }, labels() );
	expect( silent.notice ).toBe( labels().plupload.http_error_image );
} );

test( 'dismiss removes the item', () => {
	let state = added( [ f( 'x.svg' ) ] );
	const id = nextQueued( state );
	state = settle( start( state, id ), id, { error: uploadFailed( 'x.svg', 'No.' ) }, labels() );
	expect( dismiss( state, id ).items ).toEqual( [] );
} );

test( 'the functions do not change the state they are given', () => {
	const state = added( [ f( 'a.jpg' ) ] );
	const frozen = JSON.stringify( state );
	start( state, nextQueued( state ) );
	enqueue( state, [ f( 'b.jpg' ) ], settings(), labels() );
	expect( JSON.stringify( state ) ).toBe( frozen );
} );

test( 'errorText maps a code to classic\'s text, %s the file\'s name, and an unknown code to default_error', () => {
	expect( errorText( 'file_exceeds_size_limit', labels(), 'a.jpg' ) ).toBe( 'a.jpg exceeds the maximum upload size for this site.' );
	expect( errorText( 'error_uploading', labels(), 'a.jpg' ) ).toBe( '“a.jpg” has failed to upload.' );
	expect( errorText( 'http_error_image', labels() ) ).toBe( labels().plupload.http_error_image );
	expect( errorText( 'no_such_code', labels() ) ).toBe( labels().plupload.default_error );
	expect( errorText( 'io_error', {} ) ).toBe( '' );
} );
