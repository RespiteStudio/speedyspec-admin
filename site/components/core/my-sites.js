import { computed, nextTick, ref, shallowRef, watch } from 'vue';
import api from '@wp-admin/api';
import { noticeElementId } from '../../runtime/notices.js';
import InlineMarkup from '../../kit/InlineMarkup.js';
import LegacyHtml from '../../kit/LegacyHtml.js';
import PluginNote from './list-table-parts/plugin-note.js';
import { DieError, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';

const ROUTE = 'wp-admin/v1/my-sites/primary';
const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const isObject = ( value ) => Boolean( value && typeof value === 'object' && ! Array.isArray( value ) );

/**
 * Default implementation of core/my-sites: wp-admin/my-sites.php as it prints it inside the
 * page host's `.wrap` (whose `h1` is the page title): Add New Site and the header end, then
 * form#myblogs with choose_primary_blog()'s form table (a select of the sites' addresses, the
 * only site's address, or "Not available"), what `myblogs_allblogs_options` printed,
 * `ul.my-sites.striped` (the global settings under "Global Settings", then each site: its name,
 * Visit | Dashboard or what `myblogs_blog_actions` made, then its `myblogs_options`), and Save
 * Changes when WordPress says it shows. Without any site, classic's error notice and no form.
 *
 * Plugin output is kit/LegacyHtml with its scripts, beside the note that this screen does not save
 * the fields plugins add (Users Q1). Save Changes posts the chosen site; the answer's notices
 * ("Settings saved.") go to the page's notices, the first takes the focus, and the answer's page
 * replaces the one shown. A refusal is said in a page notice. With no select it posts nothing and
 * reads the page again, as the classic form reloads. Answers are dropped when the page's data
 * changes.
 */
export default {
	name: 'MySites',
	components: { InlineMarkup, LegacyHtml, PluginNote, DieError },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed, dieError } = usePageChrome( props );
		const { router, notices, failed } = usePageActions( { pathname: '/wp-admin/my-sites.php' } );

		// What the server last said, the select's value, and the save's state.
		const shown = shallowRef( props.data );
		const choice = ref( '' );
		const saving = ref( false );
		const emptyDismissed = ref( false );
		let generation = 0;

		function show( next ) {
			shown.value = isObject( next ) ? next : {};
			const selected = shown.value.primary?.selected;
			choice.value = selected === null || selected === undefined ? '' : String( selected );
		}

		watch( () => props.data, ( next ) => {
			generation++;
			saving.value = false;
			emptyDismissed.value = false;
			show( next );
		}, { immediate: true } );

		const primary = computed( () => ( isObject( shown.value.primary ) ? shown.value.primary : { kind: 'none', options: [], label: '', text: '' } ) );
		const sites = computed( () => list( shown.value.sites ).filter( isObject ) );

		function addNotice( notice ) {
			const markup = typeof notice.markup === 'string' && notice.markup !== '' ? { markup: notice.markup } : {};
			return notices?.add?.( { type: notice.type, message: notice.message, ...markup, dismissible: true, scope: 'page' } ) ?? null;
		}

		async function focusNotice( id ) {
			if ( typeof id !== 'string' ) {
				return;
			}
			await nextTick();
			globalThis.document?.getElementById?.( noticeElementId( id ) )?.focus?.();
		}

		async function save() {
			if ( saving.value ) {
				return;
			}
			// As the classic form without the select: nothing to store, the page is read again.
			if ( primary.value.kind !== 'select' || choice.value === '' ) {
				await router?.refresh?.();
				return;
			}
			const at = generation;
			saving.value = true;
			try {
				const answer = await api.post( ROUTE, { blog: Number( choice.value ) } );
				if ( at !== generation ) {
					return;
				}
				if ( isObject( answer?.data ) ) {
					show( answer.data );
				}
				const ids = list( answer?.notices ).filter( isObject ).map( addNotice );
				emit( 'saved', answer );
				await focusNotice( ids[ 0 ] );
			} catch ( reason ) {
				if ( at === generation ) {
					await failed( reason, 'Could not save the primary site:' );
				}
			} finally {
				if ( at === generation ) {
					saving.value = false;
				}
			}
		}

		return {
			pageFailed, dieError, shown, primary, sites, choice, saving, emptyDismissed, save,
			dismissEmpty: () => {
				emptyDismissed.value = true;
			},
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-my-sites-failed">{{ $__( 'The My Sites page could not be loaded.', 'wp-admin-site' ) }}</p>
		<DieError v-else-if="dieError" :error="dieError" classes="wp-admin-my-sites-error" />
		<div v-else class="wp-admin-my-sites">
			<a v-if="shown.signUp" :href="shown.signUp.href" class="page-title-action">{{ shown.signUp.label }}</a>
			<template v-if="shown.empty">
				<div v-if="! emptyDismissed" class="notice notice-error is-dismissible"><p><InlineMarkup :html="shown.empty.markup ?? ''" /></p><button type="button" class="notice-dismiss" @click="dismissEmpty"><span class="screen-reader-text">{{ $__( 'Dismiss this notice.', 'default' ) }}</span></button></div>
			</template>
			<template v-else>
				<hr class="wp-header-end">
				<form id="myblogs" method="post" @submit.prevent="save">
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><label for="primary_blog">{{ primary.label }}</label></th>
							<td>
								<select v-if="primary.kind === 'select'" id="primary_blog" name="primary_blog" v-model="choice">
									<option v-for="option in primary.options" :key="option.value" :value="String( option.value )">{{ option.label }}</option>
								</select>
								<template v-else>{{ primary.text }}</template>
							</td>
						</tr>
					</table>
					<LegacyHtml v-if="shown.allBlogsHtml" :html="shown.allBlogsHtml" />
					<br clear="all" />
					<ul class="my-sites striped">
						<template v-if="shown.globalHtml">
							<h2>{{ $__( 'Global Settings', 'default' ) }}</h2>
							<LegacyHtml :html="shown.globalHtml" />
						</template>
						<li v-for="site in sites" :key="site.id">
							<h2>{{ site.name }}</h2>
							<p class="my-sites-actions">
								<LegacyHtml v-if="site.actionsHtml" tag="span" :html="site.actionsHtml" />
								<template v-else><a :href="site.visitUrl">{{ $__( 'Visit', 'default' ) }}</a><template v-if="site.dashboardPath"> | <a :href="site.dashboardPath">{{ $__( 'Dashboard', 'default' ) }}</a></template></template>
							</p>
							<LegacyHtml v-if="site.optionsHtml" :html="site.optionsHtml" />
						</li>
					</ul>
					<PluginNote v-if="shown.note" />
					<p v-if="shown.showSave" class="submit"><input type="submit" name="submit" id="submit" class="button button-primary" :value="$__( 'Save Changes', 'default' )" :disabled="saving" /></p>
				</form>
			</template>
		</div>
	`,
};
