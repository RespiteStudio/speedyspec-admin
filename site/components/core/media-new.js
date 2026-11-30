import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import api from '@wp-admin/api';
import { __, sprintf } from '../../runtime/text.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import LegacyHtml from '../../kit/LegacyHtml.js';
import { failureText, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import MediaNewItem from './media-new/item.js';
import { attachmentItem, dismiss, emptyQueue, enqueue, nextQueued, retry, settle, start } from './media-new/queue.js';

const UPLOAD = 'wp-admin/v1/media/upload';
const PREFERENCES = 'wp-admin/v1/screen-preferences/media';
const HOOKS = [ 'preUpload', 'prePlupload', 'postPlupload', 'preHtml', 'postHtml', 'postUpload' ];

const text = ( value ) => ( typeof value === 'string' ? value : '' );
const isPlain = ( value ) => Boolean( value ) && typeof value === 'object' && ! Array.isArray( value );
// A bypass sentence: the inline markup around its button. The parser of kit/InlineMarkup drops the
// whitespace a fragment starts with, so the space after the button is kept apart (`gap`).
const sentence = ( value ) => ( { before: text( value?.before ), button: text( value?.button ), after: text( value?.after ), gap: /^\s/.test( text( value?.after ) ) ? ' ' : '' } );

/**
 * Default implementation of core/media-new: Upload New Media (wp-admin/media-new.php), the form
 * media_upload_form() prints, driven by handlers.js's behaviour. The body has the classes
 * WordPress names while it is shown.
 *
 * - The multi-file uploader (`#plupload-upload-ui`): Select Files (a native multiple file field)
 *   and the drop area (`drag-over` while files are dragged over it) add files to the queue
 *   (media-new/queue.js), which refuses what handlers.js refuses before uploading. The files
 *   post `media/upload` one at a time, in order, each a `.media-item` in `#media-items`: its
 *   progress, then its details (media-new/item.js), or the failure with Dismiss ("Error
 *   dismissed." is spoken and Select Files takes the focus). An image whose upload answered a
 *   5xx with `X-WP-Upload-Attachment-ID` is post-processed again through `wp/v2`, five times at
 *   most, then its attachment is deleted.
 * - The browser uploader (`#html-upload-ui`): Upload posts the one file to the same route, then
 *   opens the Media list (`upload.php`), as media-new.php redirects; a refusal is said in a page
 *   notice.
 * - The switch buttons store the uploader (`screen-preferences/media`), then swap the part and
 *   focus its field, as switchUploader() does.
 * - The upload UI hooks' output goes through kit/LegacyHtml where media_upload_form() prints it.
 *
 * Answers are dropped when the page's data changes or it unmounts.
 */
export default {
	name: 'MediaNew',
	components: { InlineMarkup, LegacyHtml, MediaNewItem },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const { speak, say, failed, follow } = usePageActions( { pathname: '/wp-admin/media-new.php', failureText } );

		const queue = shallowRef( emptyQueue() );
		const uploader = ref( 'multi' );
		const itemsHidden = ref( false );
		const dragging = ref( false );
		const sending = ref( false );
		const browse = ref( null );
		const single = ref( null );
		let switching = false;
		let running = false;
		let generation = 0;

		const labels = computed( () => ( isPlain( props.data?.labels ) ? props.data.labels : {} ) );
		const settings = computed( () => ( isPlain( props.data?.settings ) ? props.data.settings : {} ) );
		const postId = computed( () => ( Number.isInteger( props.data?.postId ) && props.data.postId > 0 ? props.data.postId : 0 ) );
		const hooks = computed( () => Object.fromEntries( HOOKS.map( ( key ) => [ key, text( props.data?.hooks?.[ key ] ) ] ) ) );
		const flash = computed( () => sentence( labels.value.flashBypass ) );
		const html = computed( () => sentence( labels.value.htmlBypass ) );
		const listed = computed( () => queue.value.items.filter( ( entry ) => entry.status !== 'failed' ) );
		const formClasses = computed( () => [ 'media-upload-form', 'type-form', 'validate', { 'html-uploader': uploader.value === 'html' } ] );

		/** The upload's request: the file as `async-upload`, `post_id` and the page's params. */
		function uploadForm( file, name ) {
			const form = new globalThis.FormData();
			if ( file ) {
				form.append( 'async-upload', file, name ?? file.name );
			}
			form.append( 'post_id', String( postId.value ) );
			const params = isPlain( props.data?.params ) ? props.data.params : {};
			for ( const [ key, value ] of Object.entries( params ) ) {
				if ( [ 'string', 'number', 'boolean' ].includes( typeof value ) ) {
					form.append( key, String( value ) );
				}
			}
			return form;
		}

		// The multi-file uploader -------------------------------------------------------------------

		function add( files ) {
			const chosen = Array.from( files ?? [] );
			if ( chosen.length === 0 ) {
				return;
			}
			queue.value = enqueue( queue.value, chosen, settings.value, labels.value );
			run();
		}

		function chosen( event ) {
			add( event?.target?.files );
			// The same file can be chosen again.
			if ( event?.target ) {
				try {
					event.target.value = '';
				} catch {
					// A read-only value (a test's files) is left as it is.
				}
			}
		}

		function drop( event ) {
			dragging.value = false;
			add( event?.dataTransfer?.files );
		}

		/** Uploads the queued files one at a time, in order, as plupload's queue does. */
		async function run() {
			if ( running ) {
				return;
			}
			running = true;
			const at = generation;
			try {
				let id = nextQueued( queue.value );
				while ( id !== null && at === generation ) {
					await uploadOne( id, at );
					id = nextQueued( queue.value );
				}
			} finally {
				if ( at === generation ) {
					running = false;
				}
			}
		}

		async function uploadOne( id, at ) {
			queue.value = start( queue.value, id );
			const entry = queue.value.items.find( ( item ) => item.id === id );
			try {
				const answer = await api.post( UPLOAD, uploadForm( entry.file, entry.name ) );
				if ( at !== generation ) {
					return;
				}
				emit( 'saved', answer );
				queue.value = settle( queue.value, id, { item: isPlain( answer?.item ) ? answer.item : {} }, labels.value );
			} catch ( error ) {
				if ( at !== generation ) {
					return;
				}
				console.warn( 'Could not upload the file:', error );
				queue.value = settle( queue.value, id, { error }, labels.value );
				const settled = queue.value.items.find( ( item ) => item.id === id );
				if ( settled?.status === 'error' ) {
					speak( sprintf( __( '%s has failed to upload.', 'default' ), entry.name ) );
				} else if ( settled?.status === 'retrying' ) {
					await retrySubSizes( id, at );
				}
			}
		}

		/** handlers.js tryAgain(): post-process the attachment again, then clean it up. */
		async function retrySubSizes( id, at ) {
			for ( ;; ) {
				const step = retry( queue.value, id, labels.value );
				queue.value = step.state;
				if ( step.action === 'cleanup' ) {
					try {
						await api.del( `wp/v2/media/${ step.attachmentId }?force=true` );
					} catch ( error ) {
						console.warn( 'Could not remove the attachment:', error );
					}
					return;
				}
				if ( step.action !== 'post-process' ) {
					return;
				}
				try {
					const attachment = await api.post( `wp/v2/media/${ step.attachmentId }/post-process`, { action: 'create-image-subsizes' } );
					if ( at !== generation ) {
						return;
					}
					queue.value = settle( queue.value, id, { item: attachmentItem( attachment ) }, labels.value );
					return;
				} catch ( error ) {
					if ( at !== generation ) {
						return;
					}
					const status = Number( error?.status ) || 0;
					if ( status < 500 || status >= 600 ) {
						queue.value = settle( queue.value, id, { error, retried: true }, labels.value );
						return;
					}
				}
			}
		}

		async function dismissItem( id ) {
			queue.value = dismiss( queue.value, id );
			speak( __( 'Error dismissed.', 'default' ) );
			await nextTick();
			browse.value?.focus?.();
		}

		// The browser uploader ----------------------------------------------------------------------

		async function submitHtml() {
			if ( sending.value || uploader.value !== 'html' ) {
				return;
			}
			const at = generation;
			const file = single.value?.files?.[ 0 ] ?? null;
			sending.value = true;
			try {
				const answer = await api.post( UPLOAD, uploadForm( file ) );
				if ( at !== generation ) {
					return;
				}
				emit( 'saved', answer );
				await follow( { redirect: 'upload.php', location: null } );
			} catch ( error ) {
				if ( at !== generation ) {
					return;
				}
				// As media-new.php's wp_die( $upload_id ): the reason.
				const reason = error?.code === 'upload_failed' ? text( error?.data?.detail ) : '';
				if ( reason !== '' ) {
					console.warn( 'Could not upload the file:', error );
					await say( reason );
				} else {
					await failed( error, 'Could not upload the file:' );
				}
			} finally {
				if ( at === generation ) {
					sending.value = false;
				}
			}
		}

		// The switch --------------------------------------------------------------------------------

		async function switchTo( kind ) {
			if ( switching ) {
				return;
			}
			const at = generation;
			switching = true;
			try {
				const answer = await api.post( PREFERENCES, { uploader: kind } );
				if ( at !== generation ) {
					return;
				}
				emit( 'saved', answer );
				uploader.value = kind;
				itemsHidden.value = kind === 'html';
				await nextTick();
				( kind === 'html' ? single : browse ).value?.focus?.();
			} catch ( error ) {
				if ( at === generation ) {
					await failed( error, 'Could not switch the uploader:' );
				}
			} finally {
				switching = false;
			}
		}

		// Lifecycle ---------------------------------------------------------------------------------

		function reset() {
			generation++;
			running = false;
			switching = false;
			sending.value = false;
			dragging.value = false;
			itemsHidden.value = false;
			queue.value = emptyQueue();
			uploader.value = props.data?.uploader === 'html' ? 'html' : 'multi';
		}

		watch( () => props.data, reset, { immediate: true } );
		onBeforeUnmount( () => {
			generation++;
		} );

		return {
			pageFailed, labels, settings, hooks, flash, html, queue, listed, uploader, itemsHidden, dragging, sending, browse, single, postId, formClasses,
			chosen, drop, submitHtml, switchTo, dismissItem, text,
			// As uploadProgress(): the file's percent.
			percentText: ( entry ) => String( entry.percent ) + '%',
			multiple: computed( () => settings.value.multiSelection !== false ),
			dismissText: computed( () => text( labels.value.plupload?.dismiss ) ),
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-media-new-failed">{{ $__( 'The Upload New Media page could not be loaded.', 'wp-admin-site' ) }}</p>
		<form v-else id="file-form" enctype="multipart/form-data" method="post" :class="formClasses" @submit.prevent="submitHtml">
			<p v-if="! data.canUpload"><InlineMarkup :html="text( data.cannotUploadMarkup )" /></p>
			<template v-else>
				<div id="media-upload-notice"></div>
				<div id="media-upload-error"><div v-if="queue.notice" class="notice notice-error"><p>{{ queue.notice }}</p></div></div>
				<LegacyHtml v-if="data.overQuota" :html="text( data.overQuotaHtml )" />
				<template v-else>
					<LegacyHtml v-if="hooks.preUpload" :html="hooks.preUpload" />
					<div v-show="uploader === 'multi'" id="plupload-upload-ui" :class="[ 'hide-if-no-js', 'drag-drop', { 'drag-over': dragging } ]">
						<LegacyHtml v-if="hooks.prePlupload" :html="hooks.prePlupload" />
						<div id="drag-drop-area" @dragover.prevent="dragging = true" @dragleave="dragging = false" @drop.prevent="drop">
							<div class="drag-drop-inside">
								<p class="drag-drop-info">{{ text( labels.dropFiles ) }}</p>
								<p>{{ text( labels.or ) }}</p>
								<p class="drag-drop-buttons"><input id="plupload-browse-button" ref="browse" type="file" class="button" :multiple="multiple" :aria-label="text( labels.selectFiles )" @change="chosen" /></p>
							</div>
						</div>
						<p class="upload-flash-bypass"><InlineMarkup :html="flash.before" /><button type="button" class="button-link" @click="switchTo( 'html' )">{{ flash.button }}</button>{{ flash.gap }}<InlineMarkup :html="flash.after" /></p>
						<LegacyHtml v-if="hooks.postPlupload" :html="hooks.postPlupload" />
					</div>
					<div v-show="uploader === 'html'" id="html-upload-ui">
						<LegacyHtml v-if="hooks.preHtml" :html="hooks.preHtml" />
						<p id="async-upload-wrap">
							<label class="screen-reader-text" for="async-upload">{{ text( labels.upload ) }}</label>
							<input id="async-upload" ref="single" type="file" name="async-upload" />
							<input id="html-upload" type="submit" name="html-upload" class="button button-primary" :value="text( labels.upload )" :disabled="sending" />
							<a href="#" @click.prevent>{{ text( labels.cancel ) }}</a>
						</p>
						<div class="clear"></div>
						<p class="upload-html-bypass hide-if-no-js"><InlineMarkup :html="html.before" /><button type="button" class="button-link" @click="switchTo( 'multi' )">{{ html.button }}</button>{{ html.gap }}<InlineMarkup :html="html.after" /></p>
						<LegacyHtml v-if="hooks.postHtml" :html="hooks.postHtml" />
					</div>
					<p class="max-upload-size">{{ text( data.maxUploadSizeText ) }}</p>
					<LegacyHtml v-if="hooks.postUpload" :html="hooks.postUpload" />
				</template>
			</template>
			<div v-show="! itemsHidden" id="media-items" class="hide-if-no-js">
				<div v-for="entry in listed" :id="'media-item-' + entry.id" :key="entry.id" :class="[ 'media-item', 'child-of-' + postId, { error: entry.status === 'refused' } ]">
					<p v-if="entry.status === 'refused'">{{ entry.message }}</p>
					<div v-else-if="entry.status === 'error'" :id="'error-description-' + entry.id" class="notice notice-error error-div error"><button :id="'dismiss-' + entry.id" type="button" class="dismiss button-link" :aria-describedby="'error-description-' + entry.id" @click="dismissItem( entry.id )">{{ dismissText }}</button> <strong>{{ entry.message }}</strong><br />{{ entry.detail }}</div>
					<MediaNewItem v-else-if="entry.status === 'done'" :item="entry.item" :labels="labels" />
					<template v-else>
						<div class="filename original"> {{ entry.name }}</div>
						<div class="progress"><div class="percent">{{ percentText( entry ) }}</div><div class="bar" :style="{ width: ( entry.percent * 2 ) + 'px' }"></div></div>
					</template>
				</div>
			</div>
		</form>
	`,
};
