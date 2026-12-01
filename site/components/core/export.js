import { computed, reactive, ref, watch } from 'vue';
import { __ } from '../../runtime/text.js';
import { sitePrefix } from '../../runtime/router.js';
import { decodeEntities } from '../../kit/Interpolate.js';
import LegacyHtml from '../../kit/LegacyHtml.js';
import { usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import { defaultFields } from './export/query.js';
import { useExportDownload } from './export/download.js';

// The hidden frame the form submits into (export/download.js).
export const DOWNLOAD_FRAME = 'detached-export-download';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const isOption = ( option ) => Boolean( option && typeof option.value === 'string' && typeof option.label === 'string' );
const optionsOf = ( value ) => list( value ).filter( isOption );
const isChoice = ( choice ) => isOption( choice ) && choice.value !== '';

/**
 * The form's action: the download's path (relative to the admin of the site shown) as an absolute
 * URL of the admin's origin, or null for one the URL parser resolves elsewhere. Pure.
 */
export function downloadAction( action, where ) {
	if ( typeof action !== 'string' || action === '' ) {
		return null;
	}
	try {
		const url = new URL( action, where.origin + sitePrefix( where.pathname ) + '/wp-admin/' );
		return url.origin === where.origin ? url.href : null;
	} catch {
		return null;
	}
}

/**
 * Default implementation of core/export: Export (wp-admin/export.php) in its classic markup: the
 * intro, then form#export-filters with the `content` choices and the three filter lists, each
 * field named and identified as classic's, what `export_filters` printed (kit/LegacyHtml) and
 * Download Export File. The body has the classes WordPress names while the page is shown, and the
 * frame the page's title (usePageChrome()).
 *
 * Everything WordPress decides comes as data: the choices, the options, the download's target and
 * fixed fields. The page reproduces export_add_js(): only the filters of the checked choice are
 * shown, and every field stays in the form, so the query is classic's (export/query.js). The form
 * is a real GET into a hidden frame: the download is classic's file handler, and it leaves the
 * address and history alone. A page the frame loads instead is said in the page's error notice
 * (usePageActions() say()), and the frame is replaced by a fresh one (export/download.js).
 */
export default {
	name: 'Export',
	components: { LegacyHtml },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	setup( props ) {
		const { pageFailed } = usePageChrome( props );
		const { notices, say, where } = usePageActions( { pathname: '/wp-admin/export.php' } );
		const frame = ref( null );
		// A page the frame loads is said in the page's error notice (spoken, focused); a new download
		// or a new visit withdraws it.
		let notice = null;
		const download = useExportDownload( frame, {
			onFailure: async ( message ) => {
				notice = await say( message );
			},
		} );
		function dismiss() {
			if ( notice ) {
				notices?.dismiss?.( notice );
			}
			notice = null;
		}

		const choices = computed( () => list( props.data?.choices ).filter( isChoice ) );
		const hidden = computed( () => Object.entries( props.data?.download?.hidden ?? {} ).filter( ( [ name, value ] ) => name !== '' && ( typeof value === 'string' || typeof value === 'number' ) ) );
		const action = computed( () => downloadAction( props.data?.download?.action, where() ) );
		const options = computed( () => ( {
			categories: optionsOf( props.data?.categories ),
			postAuthors: optionsOf( props.data?.authors?.posts ),
			pageAuthors: optionsOf( props.data?.authors?.pages ),
			months: {
				post: optionsOf( props.data?.months?.post ),
				page: optionsOf( props.data?.months?.page ),
				attachment: optionsOf( props.data?.months?.attachment ),
			},
			statuses: optionsOf( props.data?.statuses ),
		} ) );

		// The checked choice and the filter fields: classic's form, untouched, for each new visit.
		const content = ref( 'all' );
		const fields = reactive( {} );
		function reset() {
			const values = choices.value.map( ( choice ) => choice.value );
			content.value = values.includes( 'all' ) ? 'all' : values[ 0 ] ?? 'all';
			Object.assign( fields, defaultFields( props.data ) );
			dismiss();
		}
		watch( () => props.data, reset, { immediate: true } );

		// export_add_js(): the filters a choice shows.
		const showing = computed( () => choices.value.find( ( choice ) => choice.value === content.value )?.filters ?? null );

		return {
			pageFailed, frame, frameName: DOWNLOAD_FRAME, choices, hidden, action, options, content, fields, showing,
			frameKey: download.frameKey,
			dismiss,
			select: computed( () => decodeEntities( __( '&mdash; Select &mdash;', 'default' ) ) ),
			intro: computed( () => [
				__( 'When you click the button below WordPress will create an XML file for you to save to your computer.', 'default' ),
				__( 'This format, which is called WordPress eXtended RSS or WXR, will contain your posts, pages, comments, custom fields, categories, and tags.', 'default' ),
				decodeEntities( __( 'Once you&#8217;ve saved the download file, you can use the Import function in another WordPress installation to import the content from this site.', 'default' ) ),
			] ),
		};
	},
	template: `
		<p v-if="pageFailed || ! action" class="wp-admin-export-failed">{{ $__( 'The Export page could not be loaded.', 'wp-admin-site' ) }}</p>
		<div v-else class="wp-admin-export">
			<p v-for="( text, index ) in intro" :key="index">{{ text }}</p>

			<h2>{{ $__( 'Choose what to export', 'default' ) }}</h2>
			<form method="get" id="export-filters" :action="action" :target="frameName" @submit="dismiss">
				<fieldset>
					<!-- translators: Hidden accessibility text. -->
					<legend class="screen-reader-text">{{ $__( 'Content to export', 'default' ) }}</legend>
					<input v-for="[ name, value ] in hidden" :key="name" type="hidden" :name="name" :value="value" />
					<template v-for="choice in choices" :key="choice.value">
						<p><label><input type="radio" name="content" :value="choice.value" v-model="content" :aria-describedby="choice.value === 'all' ? 'all-content-desc' : null" /> {{ choice.label }}</label></p>
						<p v-if="choice.value === 'all'" class="description" id="all-content-desc">{{ $__( 'This will contain all of your posts, pages, comments, custom fields, terms, navigation menus, and custom posts.', 'default' ) }}</p>

						<ul v-if="choice.filters === 'posts'" v-show="showing === 'posts'" id="post-filters" class="export-filters">
							<li>
								<label><span class="label-responsive">{{ $__( 'Categories:', 'default' ) }}</span>
								<select name="cat" id="cat" class="postform" v-model="fields.cat"><option v-for="option in options.categories" :key="option.value" :value="option.value">{{ option.label }}</option></select>
								</label>
							</li>
							<li>
								<label><span class="label-responsive">{{ $__( 'Authors:', 'default' ) }}</span>
								<select v-if="options.postAuthors.length > 0" name="post_author" class="" v-model="fields.post_author"><option v-for="option in options.postAuthors" :key="option.value" :value="option.value">{{ option.label }}</option></select>
								</label>
							</li>
							<li>
								<fieldset>
								<!-- translators: Hidden accessibility text. -->
								<legend class="screen-reader-text">{{ $__( 'Date range:', 'default' ) }}</legend>
								<label for="post-start-date" class="label-responsive">{{ $__( 'Start date:', 'default' ) }}</label>
								<select name="post_start_date" id="post-start-date" v-model="fields.post_start_date"><option value="0">{{ select }}</option><option v-for="option in options.months.post" :key="option.value" :value="option.value">{{ option.label }}</option></select>
								<label for="post-end-date" class="label-responsive">{{ $__( 'End date:', 'default' ) }}</label>
								<select name="post_end_date" id="post-end-date" v-model="fields.post_end_date"><option value="0">{{ select }}</option><option v-for="option in options.months.post" :key="option.value" :value="option.value">{{ option.label }}</option></select>
								</fieldset>
							</li>
							<li>
								<label for="post-status" class="label-responsive">{{ $__( 'Status:', 'default' ) }}</label>
								<select name="post_status" id="post-status" v-model="fields.post_status"><option v-for="option in options.statuses" :key="option.value" :value="option.value">{{ option.label }}</option></select>
							</li>
						</ul>

						<ul v-if="choice.filters === 'pages'" v-show="showing === 'pages'" id="page-filters" class="export-filters">
							<li>
								<label><span class="label-responsive">{{ $__( 'Authors:', 'default' ) }}</span>
								<select v-if="options.pageAuthors.length > 0" name="page_author" class="" v-model="fields.page_author"><option v-for="option in options.pageAuthors" :key="option.value" :value="option.value">{{ option.label }}</option></select>
								</label>
							</li>
							<li>
								<fieldset>
								<!-- translators: Hidden accessibility text. -->
								<legend class="screen-reader-text">{{ $__( 'Date range:', 'default' ) }}</legend>
								<label for="page-start-date" class="label-responsive">{{ $__( 'Start date:', 'default' ) }}</label>
								<select name="page_start_date" id="page-start-date" v-model="fields.page_start_date"><option value="0">{{ select }}</option><option v-for="option in options.months.page" :key="option.value" :value="option.value">{{ option.label }}</option></select>
								<label for="page-end-date" class="label-responsive">{{ $__( 'End date:', 'default' ) }}</label>
								<select name="page_end_date" id="page-end-date" v-model="fields.page_end_date"><option value="0">{{ select }}</option><option v-for="option in options.months.page" :key="option.value" :value="option.value">{{ option.label }}</option></select>
								</fieldset>
							</li>
							<li>
								<label for="page-status" class="label-responsive">{{ $__( 'Status:', 'default' ) }}</label>
								<select name="page_status" id="page-status" v-model="fields.page_status"><option v-for="option in options.statuses" :key="option.value" :value="option.value">{{ option.label }}</option></select>
							</li>
						</ul>

						<ul v-if="choice.filters === 'attachment'" v-show="showing === 'attachment'" id="attachment-filters" class="export-filters">
							<li>
								<fieldset>
								<!-- translators: Hidden accessibility text. -->
								<legend class="screen-reader-text">{{ $__( 'Date range:', 'default' ) }}</legend>
								<label for="attachment-start-date" class="label-responsive">{{ $__( 'Start date:', 'default' ) }}</label>
								<select name="attachment_start_date" id="attachment-start-date" v-model="fields.attachment_start_date"><option value="0">{{ select }}</option><option v-for="option in options.months.attachment" :key="option.value" :value="option.value">{{ option.label }}</option></select>
								<label for="attachment-end-date" class="label-responsive">{{ $__( 'End date:', 'default' ) }}</label>
								<select name="attachment_end_date" id="attachment-end-date" v-model="fields.attachment_end_date"><option value="0">{{ select }}</option><option v-for="option in options.months.attachment" :key="option.value" :value="option.value">{{ option.label }}</option></select>
								</fieldset>
							</li>
						</ul>
					</template>
				</fieldset>

				<LegacyHtml v-if="typeof data.filtersHtml === 'string'" :html="data.filtersHtml" />

				<p class="submit"><input type="submit" name="submit" id="submit" class="button button-primary" :value="$__( 'Download Export File', 'default' )" /></p>
			</form>
			<iframe ref="frame" :key="frameKey" :name="frameName" hidden></iframe>
		</div>
	`,
};
