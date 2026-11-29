import { computed, inject, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import api from '@wp-admin/api';
import InertHtml from '../../../kit/InertHtml.js';
import Interpolate, { decodeEntities } from '../../../kit/Interpolate.js';
import LegacyHtml from '../../../kit/LegacyHtml.js';
import { __ } from '../../../runtime/text.js';
import { usePageActions } from '../list-table-parts/page-chrome.js';
import { adminHref } from '../dashboard-parts/links.js';
import { copyText } from './copy.js';
import { sizeCells, withSizes } from './sizes.js';

/*
 * The Info tab, in the markup of site-health-info.php (`div.health-check-body.health-check-debug-tab`)
 * as site-health.js runs it:
 *
 * - "Site Health Info", the intro (its link opens the Status tab through the router's link rule),
 *   and the Copy button, which puts the copy text WordPress gives (with the directory sizes in it,
 *   site-health/sizes.js) on the clipboard (site-health/copy.js): "Copied!" for 3 seconds after
 *   the last copy, and the message spoken.
 * - The accordion of the sections WordPress gives, in order: each trigger with its title and
 *   count (the spinner on Directories and Sizes), each panel hidden until its trigger opens it,
 *   with the description and the table of the fields (texts; an array value as a list of
 *   "name: value"; the size cells, `td.<field id>`). A core section's description is inert
 *   (kit/InertHtml); a plugin's runs as classic prints it (kit/LegacyHtml): plugin JS is trusted.
 * - The accordion's hash: a click writes `#health-check-section-<id>` to the address
 *   (router.setAddress() with `hash`: one history entry, no data read), and the page keeps itself
 *   on Back and Forward between those entries (pageState.onAddress()); a load with such a hash
 *   opens that section.
 * - The directory sizes, when WordPress shows Directories and Sizes (`info.sizes`): core's
 *   `GET wp-site-health/v1/directory-sizes`, as getDirectorySizes() asks it. After 3 seconds
 *   "please wait" is spoken; once answered (or failed) the spinner hides and, when the answer
 *   took more than 3 seconds, the stored score is shown after classic's delay (`score`). Without
 *   the section the stored score is shown at once. A failed request keeps "Loading…" in the cells
 *   and the `loading...` markers in the copy text, as classic does.
 */

export const SIZES_ROUTE = 'wp-site-health/v1/directory-sizes';
const SECTION_PREFIX = 'health-check-section-';
const WAIT_MS = 3000;
const COPIED_MS = 3000;

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const isObject = ( value ) => Boolean( value ) && typeof value === 'object' && ! Array.isArray( value );
const text = ( value ) => ( typeof value === 'string' ? value : '' );

/** The section a hash names (`#health-check-section-<id>`), or null. */
function hashSection( hash ) {
	let value = typeof hash === 'string' ? hash : '';
	try {
		value = decodeURIComponent( value );
	} catch {
		return null;
	}
	return value.startsWith( '#' + SECTION_PREFIX ) ? value.slice( SECTION_PREFIX.length + 1 ) : null;
}

export default {
	name: 'SiteHealthInfo',
	components: { InertHtml, Interpolate, LegacyHtml },
	props: {
		// The page's `info`: `sections`, `copyText`, `sizes`.
		info: { type: Object, required: true },
	},
	emits: [ 'score' ],
	setup( props, { emit } ) {
		const { router, speak, where } = usePageActions( { pathname: '/wp-admin/site-health.php' } );
		const pageState = inject( 'pageState', null );
		const opened = ref( {} );
		const sizes = shallowRef( null );
		const sizesDone = ref( false );
		const copied = ref( false );
		const timers = new Set();
		let generation = 0;
		let controller = null;
		let copiedTimer = null;
		let removeHandler = () => {};

		const sections = computed( () => list( props.info.sections ).filter( ( section ) => isObject( section ) && typeof section.id === 'string' ) );
		const cells = computed( () => sizeCells( sizes.value ) );
		const statusHref = computed( () => adminHref( 'site-health.php' ) );
		const introText = __( 'This page can show you every detail about the configuration of your WordPress website. For any improvements that could be made, see the <a href="%s">Site Health Status</a> page.', 'default' );
		const copyIntro = __( 'If you want to export a handy list of all the information on this page, you can use the button below to copy it to the clipboard. You can then paste it in a text file and save it to your device, or paste it in an email exchange with a support engineer or theme/plugin developer for example.', 'default' );

		const later = ( callback, ms ) => {
			const id = globalThis.setTimeout( () => {
				timers.delete( id );
				callback();
			}, ms );
			timers.add( id );
			return id;
		};
		const cancel = ( id ) => {
			globalThis.clearTimeout( id );
			timers.delete( id );
		};

		/** Ends the sizes request and the timers of the run before. */
		function stop() {
			generation++;
			controller?.abort?.();
			controller = null;
			for ( const id of timers ) {
				globalThis.clearTimeout( id );
			}
			timers.clear();
			copiedTimer = null;
		}

		/** Asks for the directory sizes and fills them in, as getDirectorySizes() does. */
		async function loadSizes( run ) {
			const started = Date.now();
			const waiting = later( () => speak( __( 'Running additional tests... please wait.', 'default' ) ), WAIT_MS );
			controller = globalThis.AbortController ? new globalThis.AbortController() : null;
			let answer = null;
			try {
				answer = await api.get( SIZES_ROUTE, { _locale: 'user' }, { signal: controller?.signal } );
			} catch ( error ) {
				if ( run === generation ) {
					console.warn( 'The directory sizes could not be loaded.', error );
				}
			}
			if ( run !== generation ) {
				return;
			}
			sizes.value = isObject( answer ) ? answer : null;
			sizesDone.value = true;
			let delay = Date.now() - started;
			if ( delay > WAIT_MS ) {
				// "Please wait" was spoken: the score follows at least 3 seconds after it, or the two collide.
				delay = delay > 2 * WAIT_MS ? 0 : 6500 - delay;
				later( () => emit( 'score' ), delay );
			} else {
				cancel( waiting );
			}
		}

		function start() {
			stop();
			const run = generation;
			const wanted = hashSection( where()?.hash );
			opened.value = wanted !== null && sections.value.some( ( section ) => section.id === wanted ) ? { [ wanted ]: true } : {};
			sizes.value = null;
			sizesDone.value = false;
			copied.value = false;
			if ( props.info.sizes === true ) {
				loadSizes( run );
			} else {
				emit( 'score' );
			}
		}

		function toggle( section ) {
			const shown = where();
			router?.setAddress?.( String( shown?.pathname ?? '' ) + String( shown?.search ?? '' ) + '#' + SECTION_PREFIX + section.id, { hash: true } );
			opened.value = { ...opened.value, [ section.id ]: ! opened.value[ section.id ] };
		}

		async function copy() {
			if ( ! await copyText( withSizes( props.info.copyText, sizes.value ) ) ) {
				return;
			}
			if ( copiedTimer !== null ) {
				cancel( copiedTimer );
			}
			copied.value = true;
			copiedTimer = later( () => {
				copiedTimer = null;
				copied.value = false;
			}, COPIED_MS );
			speak( __( 'Site information has been copied to your clipboard.', 'default' ) );
		}

		/** A field's cell text: the loaded size in Directories and Sizes, as updateDirSizes() sets it, else its value. */
		const cellText = ( section, field ) => ( section.id === 'wp-paths-sizes' && field.size === true && Object.hasOwn( cells.value, field.id ) ? cells.value[ field.id ] : text( field.value ) );
		// Only a size cell has a class (`td.<field id>`), which updateDirSizes() finds it by.
		const sizeClass = ( field ) => ( field.size === true ? { class: String( field.id ) } : {} );
		const description = ( section ) => '<p>' + text( section.description ) + '</p>';

		onMounted( () => {
			// Back and Forward between the accordion's entries keep the page, as the hash keeps a classic screen.
			removeHandler = pageState?.onAddress?.( () => {} ) ?? ( () => {} );
			start();
		} );
		watch( () => props.info, start );
		onBeforeUnmount( () => {
			stop();
			removeHandler();
		} );

		return { sections, opened, sizesDone, copied, statusHref, introText, copyIntro: decodeEntities( copyIntro ), toggle, copy, cellText, sizeClass, description, list, text };
	},
	template: `
		<div class="health-check-body health-check-debug-tab hide-if-no-js">
			<h2>{{ $__( 'Site Health Info', 'default' ) }}</h2>
			<p><Interpolate :text="introText" :tags="{ a: { href: statusHref } }" /></p>
			<p>{{ copyIntro }}</p>
			<div class="site-health-copy-buttons">
				<div class="copy-button-wrapper">
					<button type="button" class="button copy-button" @click="copy">{{ $__( 'Copy site info to clipboard', 'default' ) }}</button>
					<span :class="[ 'success', { hidden: ! copied } ]" aria-hidden="true">{{ $__( 'Copied!', 'default' ) }}</span>
				</div>
			</div>
			<div id="health-check-debug" class="health-check-accordion">
				<template v-for="section in sections" :key="section.id">
					<h3 class="health-check-accordion-heading">
						<button :id="'health-check-section-' + section.id" :aria-expanded="opened[ section.id ] ? 'true' : 'false'" class="health-check-accordion-trigger" :aria-controls="'health-check-accordion-block-' + section.id" type="button" @click="toggle( section )">
							<span class="title">{{ text( section.label ) }}<template v-if="typeof section.count === 'string'">{{ ' (' + section.count + ')' }}</template></span>
							<span v-if="section.id === 'wp-paths-sizes'" class="health-check-wp-paths-sizes spinner" :style="sizesDone ? { visibility: 'hidden' } : null"></span>
							<span class="icon"></span>
						</button>
					</h3>
					<div :id="'health-check-accordion-block-' + section.id" class="health-check-accordion-panel" :hidden="! opened[ section.id ]">
						<template v-if="text( section.description ) !== ''">
							<InertHtml v-if="section.core !== false" :html="description( section )" />
							<LegacyHtml v-else :html="description( section )" />
						</template>
						<table class="widefat striped health-check-table">
							<tbody>
								<tr v-for="( field, index ) in list( section.fields )" :key="index">
									<th scope="row">{{ text( field.label ) }}</th>
									<td v-if="Array.isArray( field.value )" v-bind="sizeClass( field )"><ul><li v-for="( item, at ) in field.value" :key="at">{{ text( item?.name ) + ': ' + text( item?.value ) }}</li></ul></td>
									<td v-else v-bind="sizeClass( field )">{{ cellText( section, field ) }}</td>
								</tr>
							</tbody>
						</table>
					</div>
				</template>
			</div>
		</div>
	`,
};
