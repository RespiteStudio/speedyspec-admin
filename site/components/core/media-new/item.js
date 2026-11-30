import { inject, onBeforeUnmount, ref } from 'vue';
import { adminHref } from '../dashboard-parts/links.js';
import { copyText } from './clipboard.js';

// How long "Copied!" shows after the last copy, as handlers.js copyAttachmentUploadURLClipboard().
export const COPIED_FOR = 3000;

const text = ( value ) => ( typeof value === 'string' ? value : '' );

/**
 * An uploaded file's details, as `async-upload.php?fetch=3` prints them, from the upload's answer
 * (`item`, wp_admin_media_item()): the pinkynail, the title (bold) and the file name, both text;
 * Edit, an admin link the router opens, or "Success" for a user who may not edit it; and Copy URL
 * to clipboard, which writes the file's URL (media-new/clipboard.js), shows "Copied!" for
 * COPIED_FOR since the last copy, keeps the focus on the button and speaks `file_url_copied`.
 */
export default {
	name: 'MediaNewItem',
	props: {
		item: { type: Object, required: true },
		labels: { type: Object, required: true },
	},
	setup( props ) {
		const clipboard = inject( 'clipboard', null ) ?? globalThis.navigator?.clipboard ?? null;
		const speak = inject( 'speak', null ) ?? ( ( message ) => globalThis.wp?.a11y?.speak?.( message ) );
		const copied = ref( false );
		let timer = null;
		let alive = true;

		onBeforeUnmount( () => {
			alive = false;
			clearTimeout( timer );
		} );

		async function copy( event ) {
			const trigger = event?.currentTarget ?? null;
			try {
				await copyText( text( props.item.url ), clipboard );
			} catch ( error ) {
				console.warn( 'Could not copy the URL:', error );
				return;
			}
			if ( ! alive ) {
				return;
			}
			trigger?.focus?.();
			clearTimeout( timer );
			copied.value = true;
			timer = setTimeout( () => {
				copied.value = false;
				timer = null;
			}, COPIED_FOR );
			speak( text( props.labels?.plupload?.file_url_copied ) );
		}

		const thumbnail = () => text( props.item.thumbnail?.src );
		const editHref = () => adminHref( text( props.item.edit?.path ) );

		return { copied, copy, thumbnail, editHref, text };
	},
	template: `
		<div class="media-item-wrapper">
			<div class="attachment-details">
				<img v-if="thumbnail()" class="pinkynail" :src="thumbnail()" alt="" />
				<div class="filename new">
					<span class="media-list-title word-wrap-break-word"><strong>{{ text( item.title ) }}</strong></span>
					<span class="media-list-subtitle word-wrap-break-word">{{ text( item.filename ) }}</span>
					<div class="attachment-tools">
						<a v-if="item.edit && editHref()" class="edit-attachment" :href="editHref()">{{ text( item.edit.label ) || text( labels.edit ) }}</a>
						<span v-else-if="item.success" class="edit-attachment">{{ text( item.success ) }}</span>
						<span v-if="text( item.url )" class="media-item-copy-container copy-to-clipboard-container edit-attachment">
							<button type="button" class="button button-small copy-attachment-url" :data-clipboard-text="item.url" @click="copy">{{ text( labels.copyUrl ) }}</button>
							<span :class="[ 'success', { hidden: ! copied } ]" aria-hidden="true">{{ text( labels.copied ) }}</span>
						</span>
					</div>
				</div>
			</div>
		</div>
	`,
};
