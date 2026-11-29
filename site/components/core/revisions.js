import { computed, inject, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import api from '@wp-admin/api';
import InertHtml from '../../kit/InertHtml.js';
import LegacyHtml from '../../kit/LegacyHtml.js';
import { adminHref } from './dashboard-parts/links.js';
import { failureText, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import RevisionsMeta from './revisions/meta.js';
import RevisionsSlider from './revisions/slider.js';
import { address, diffKey, failed, fromAddress, init, isIdentical, prefetch, receive, requested, revisionsOf, select, selectPair, toggleCompareTwo } from './revisions/state.js';

const ROUTE = 'wp-admin/v1/';
const DIFFS = ROUTE + 'revisions/diffs';
// Ruling R7: the classes of the diff tables core prints, the only ones kept.
export const DIFF_CLASSES = Object.freeze( [ 'diff', 'diff-deletedline', 'diff-addedline', 'diff-context', 'diff-sub-title', 'diff-title', 'diff-split', 'content' ] );

/** The admin stylesheet the classic screen loads (wp-admin/css/revisions.css). */
export const stylesheets = [ 'revisions' ];

const text = ( value ) => ( typeof value === 'string' ? value : '' );
const isPlain = ( value ) => Boolean( value ) && typeof value === 'object' && ! Array.isArray( value );

/**
 * Default implementation of core/revisions: Compare Revisions (wp-admin/revision.php), the
 * classic `.wrap` heading and revisions.js's interface. The body has the classes WordPress names
 * while it is shown.
 *
 * - The heading: "Compare Revisions of “<link>”" (`h1.long-header`, the post's title through
 *   kit/InertHtml in the link to its editor), then Go to editor.
 * - The controls (`.revisions-controls`): Compare any two revisions (three revisions or more),
 *   Previous and Next (one handle only; disabled at the ends), the slider (revisions/slider.js)
 *   and the From and To meta (revisions/meta.js), To with its restore button.
 * - The model is revisions/state.js. Each position's diff comes from the page data or
 *   `GET revisions/diffs`, once; the neighbours are preloaded once, as revisions.js loadAll().
 *   While a diff loads the frame is `loading` (the last diff stays); a failed one shows classic's
 *   load-failure text (`diff-error`).
 * - Each step the user makes writes the address (revisions.js's router) through the router's
 *   setAddress(): pushed, no page read. Back and Forward between those addresses (pageState's
 *   onAddress()) reselect the position they name.
 * - Restore posts the revision's `restore` request and follows the answer.
 *
 * Answers are dropped when the page's data changes or it unmounts.
 */
export default {
	name: 'Revisions',
	components: { InertHtml, LegacyHtml, RevisionsMeta, RevisionsSlider },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const { router, where, failed: sayFailed, follow } = usePageActions( { pathname: '/wp-admin/revision.php', failureText } );

		const settings = computed( () => ( isPlain( props.data?.settings ) ? props.data.settings : {} ) );
		const labels = computed( () => ( isPlain( props.data?.labels ) ? props.data.labels : {} ) );
		const revisions = computed( () => revisionsOf( settings.value ) );
		const postId = computed( () => {
			const id = Number( settings.value.postId );
			return Number.isInteger( id ) && id > 0 ? id : 0;
		} );

		const state = shallowRef( init( null ) );
		const error = ref( false );
		const restoring = ref( false );
		const lastFields = shallowRef( null );
		let generation = 0;

		const key = computed( () => diffKey( state.value ) );
		const fields = computed( () => ( Object.hasOwn( state.value.diffs, key.value ) ? state.value.diffs[ key.value ] : null ) );
		watch( fields, ( value ) => {
			if ( value !== null ) {
				lastFields.value = value;
			}
		}, { immediate: true } );
		const shown = computed( () => ( error.value ? null : fields.value ?? lastFields.value ) );
		const shownFields = computed( () => ( Array.isArray( shown.value ) ? shown.value.filter( isPlain ) : [] ) );
		const loading = computed( () => ! error.value && key.value !== '' && fields.value === null );
		const identical = computed( () => fields.value !== null && ! error.value && isIdentical( fields.value ) );
		const toRevision = computed( () => revisions.value[ state.value.toIndex ] ?? null );
		const fromRevision = computed( () => ( state.value.fromIndex === null ? null : revisions.value[ state.value.fromIndex ] ?? null ) );

		// The heading -------------------------------------------------------------------------------

		const editHref = computed( () => adminHref( text( props.data?.heading?.editPath ), where() ?? undefined ) );
		const heading = computed( () => {
			const title = text( props.data?.heading?.title );
			const at = title.indexOf( '%s' );
			return at === -1 ? { before: title, after: '', link: false } : { before: title.slice( 0, at ), after: title.slice( at + 2 ), link: true };
		} );

		// The diffs ---------------------------------------------------------------------------------

		/** Asks for `keys`' diffs; a failure or no answer for the pair shown shows the error. */
		async function load( keys ) {
			const at = generation;
			state.value = requested( state.value, keys );
			try {
				const answer = await api.get( DIFFS, [ [ 'post', String( postId.value ) ], ...keys.map( ( pair ) => [ 'compare[]', pair ] ) ] );
				if ( at !== generation ) {
					return;
				}
				state.value = failed( receive( state.value, answer ), keys );
			} catch ( reason ) {
				if ( at !== generation ) {
					return;
				}
				console.warn( 'Could not load the comparison:', reason );
				state.value = failed( state.value, keys );
			}
			if ( fields.value === null && keys.includes( key.value ) ) {
				error.value = true;
			}
		}

		/** Loads the diff shown, unless it is loaded or asked for. */
		function ensure() {
			error.value = false;
			if ( key.value === '' || fields.value !== null || state.value.pending.includes( key.value ) ) {
				return;
			}
			load( [ key.value ] );
		}

		// The position ------------------------------------------------------------------------------

		/** Shows another address of this screen without reading the page (revisions.js's router). */
		function writeAddress() {
			const path = address( state.value );
			if ( path !== '' ) {
				router?.setAddress?.( adminHref( path, where() ?? undefined ) );
			}
		}

		function show( next, { commit = true } = {} ) {
			state.value = next;
			ensure();
			if ( commit ) {
				writeAddress();
			}
		}

		const step = ( delta ) => show( select( state.value, state.value.toIndex + delta ) );
		const onSelect = ( index, { commit } ) => show( select( state.value, index ), { commit } );
		const onSelectPair = ( from, to, { commit } ) => show( selectPair( state.value, from, to ), { commit } );
		const onCompareTwo = () => show( toggleCompareTwo( state.value ) );

		/** Back or Forward between this page's own addresses: the position they name. */
		function fromHistory( url ) {
			const next = fromAddress( settings.value, url );
			if ( next === null ) {
				return;
			}
			show( { ...next, diffs: state.value.diffs, pending: state.value.pending }, { commit: false } );
		}
		const removeAddressHandler = inject( 'pageState', null )?.onAddress?.( fromHistory ) ?? null;

		// Restore -----------------------------------------------------------------------------------

		async function restore( revision ) {
			const route = text( revision?.restore?.route ).replace( /^\/+/, '' );
			if ( restoring.value || props.data?.locked === true || route === '' ) {
				return;
			}
			const at = generation;
			restoring.value = true;
			try {
				const answer = await api.post( ROUTE + route, {} );
				if ( at !== generation ) {
					return;
				}
				emit( 'saved', answer );
				await follow( answer );
			} catch ( reason ) {
				if ( at === generation ) {
					await sayFailed( reason, 'Could not restore the revision:' );
				}
			} finally {
				if ( at === generation ) {
					restoring.value = false;
				}
			}
		}

		// Lifecycle ---------------------------------------------------------------------------------

		function reset() {
			generation++;
			error.value = false;
			restoring.value = false;
			lastFields.value = null;
			state.value = init( settings.value );
			ensure();
			// revisions.js loadAll(): once.
			const near = prefetch( state.value );
			if ( near.length > 0 ) {
				load( near );
			}
		}

		watch( () => props.data, reset, { immediate: true } );
		onBeforeUnmount( () => {
			generation++;
			removeAddressHandler?.();
		} );

		return {
			pageFailed, labels, revisions, state, error, loading, identical, shownFields, restoring, toRevision, fromRevision, editHref, heading,
			step, onSelect, onSelectPair, onCompareTwo, restore, text, DIFF_CLASSES,
			locked: computed( () => props.data?.locked === true ),
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-revisions-failed">{{ $__( 'The Compare Revisions page could not be loaded.', 'wp-admin-site' ) }}</p>
		<div v-else class="wrap">
			<h1 class="long-header">{{ heading.before }}<template v-if="heading.link"><a v-if="editHref" :href="editHref"><InertHtml tag="span" :html="text( data.heading?.postTitle )" /></a><InertHtml v-else tag="span" :html="text( data.heading?.postTitle )" /></template>{{ heading.after }}</h1>
			<a v-if="editHref" :href="editHref">{{ text( data.returnLabel ) }}</a>
			<div :class="[ 'revisions', { 'comparing-two-revisions': state.compareTwo, loading, 'diff-error': error } ]">
				<div class="revisions-control-frame">
					<div class="revisions-controls">
						<div v-if="revisions.length >= 3" class="revisions-checkbox">
							<div class="revision-toggle-compare-mode">
								<label><input type="checkbox" class="compare-two-revisions" :checked="state.compareTwo" @change="onCompareTwo" /> {{ text( labels.compareTwo ) }}</label>
							</div>
						</div>
						<div v-if="! state.compareTwo" class="revisions-buttons">
							<div class="revisions-previous"><input class="button button-compact" type="button" :value="text( labels.previous )" :disabled="state.toIndex <= 0" @click="step( -1 )" /></div>
							<div class="revisions-next"><input class="button button-compact" type="button" :value="text( labels.next )" :disabled="state.toIndex >= revisions.length - 1" @click="step( 1 )" /></div>
						</div>
						<RevisionsSlider
							v-if="revisions.length > 0"
							:revisions="revisions"
							:labels="labels"
							:compare-two="state.compareTwo"
							:from-index="state.fromIndex"
							:to-index="state.toIndex"
							@select="onSelect"
							@select-pair="onSelectPair"
						/>
						<div class="revisions-meta">
							<RevisionsMeta type="from" :revision="fromRevision" :labels="labels" />
							<RevisionsMeta v-if="toRevision" type="to" :revision="toRevision" :labels="labels" :locked="locked" :busy="restoring" @restore="restore" />
						</div>
					</div>
				</div>
				<div class="revisions-diff-frame">
					<div class="revisions-diff">
						<div v-if="loading" class="loading-indicator"><span class="spinner"></span></div>
						<div v-if="error" class="diff-error">{{ text( labels.loadError ) }}</div>
						<div class="diff">
							<p v-if="identical" class="revisions-identical">{{ text( labels.identical ) }}</p>
							<template v-for="field in shownFields" :key="field.id">
								<h3>{{ text( field.name ) }}</h3>
								<LegacyHtml v-if="field.legacy === true" :html="text( field.diff )" />
								<InertHtml v-else :html="text( field.diff )" :classes="DIFF_CLASSES" />
							</template>
						</div>
					</div>
				</div>
			</div>
		</div>
	`,
};
