import { computed, ref, watch } from 'vue';
import { sprintf } from '../../../runtime/text.js';
import InlineMarkup from '../../../kit/InlineMarkup.js';
import { summary } from './run-state.js';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( typeof value === 'string' ? value : '' );
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };

/** `value` as HTML text: what esc_html() gives. Pure. */
export const escapeHtml = ( value ) => text( value ).replace( /[&<>"']/g, ( character ) => ESCAPES[ character ] );

/** The complete actions that are links: `{ label, path|url, ariaLabel }`. Pure. */
export const linksOf = ( actions ) => list( actions ).filter( ( action ) => typeof action?.label === 'string' && ( typeof action.path === 'string' || typeof action.url === 'string' ) );

/**
 * A run's complete actions as the skins' bulk_footer() prints them: one paragraph of links joined by
 * " | ". A link with a `path` (relative to the admin, `hrefOf()` gives its address) emits
 * `navigate( action )`, for the page to open through the router; one with a `url` is a plain link.
 * A link's `ariaLabel` (the skin's screen reader text, e.g. `Activate “<theme>”`) is its
 * `aria-label`, so that a screen reader names it as classic's.
 */
export const CompleteActions = {
	name: 'UpdateCompleteActions',
	props: {
		actions: { type: Array, default: () => [] },
		hrefOf: { type: Function, default: ( action ) => text( action?.path ) },
	},
	emits: [ 'navigate' ],
	setup( props, { emit } ) {
		return {
			links: computed( () => linksOf( props.actions ) ),
			href: ( action ) => ( typeof action.path === 'string' ? props.hrefOf( action ) : action.url ),
			ariaOf: ( action ) => ( text( action.ariaLabel ) !== '' ? action.ariaLabel : null ),
			open: ( action, event ) => {
				if ( typeof action.path !== 'string' ) {
					return;
				}
				event?.preventDefault?.();
				emit( 'navigate', action );
			},
		};
	},
	template: '<p v-if="links.length > 0"><template v-for="( action, index ) in links" :key="index"><template v-if="index > 0"> | </template><a :href="href( action )" target="_parent" :aria-label="ariaOf( action )" @click="open( action, $event )">{{ action.label }}</a></template></p>',
};

/**
 * What the bulk skin prints for a run (Bulk_Upgrader_Skin and its plugin and theme skins), from
 * the run's state (package-parts/run-state.js) and the skin's strings WordPress gives (`labels`:
 * `skin_upgrade_start`, `skin_before_update_header`, `skin_update_successful`,
 * `skin_update_failed_error`, `skin_update_failed`, `skin_upgrade_end`, `moreDetails`):
 *
 * - the start text;
 * - for each item that has started, its `h2` heading ("Updating Plugin … (n/m)") with the spinner
 *   while it runs; done, the success text with "More details.", which shows and hides the log as
 *   common.js's `.js-update-details-toggle` does; failed, the log and the error notice with the
 *   message (text) in `strong`, or the skin's "The update of … failed." without one;
 * - once every item has ended, the end text and the complete actions (CompleteActions), whose
 *   `navigate( action )` it emits.
 *
 * Every text WordPress gives is markup through kit/InlineMarkup; an error message is text.
 */
export default {
	name: 'UpdateRunView',
	components: { InlineMarkup, CompleteActions },
	props: {
		state: { type: Object, required: true },
		labels: { type: Object, default: () => ( {} ) },
		completeActions: { type: Array, default: () => [] },
		hrefOf: { type: Function, default: ( action ) => text( action?.path ) },
	},
	emits: [ 'navigate' ],
	setup( props ) {
		const expanded = ref( [] );
		const items = computed( () => list( props.state?.items ) );
		const total = computed( () => items.value.length );
		const shown = computed( () => items.value.map( ( item, index ) => ( { ...item, number: index + 1 } ) ).filter( ( item ) => item.phase !== 'queued' ) );
		const ended = computed( () => summary( props.state ).ended );
		const label = ( key ) => text( props.labels?.[ key ] );

		// A run that starts again (new items) shows its logs closed.
		watch( () => props.state, ( now, before ) => {
			if ( list( before?.items )[ 0 ]?.key !== list( now?.items )[ 0 ]?.key ) {
				expanded.value = [];
			}
		} );

		return {
			shown, ended, label,
			moreDetails: computed( () => text( props.labels?.moreDetails ) ),
			heading: ( item ) => sprintf( label( 'skin_before_update_header' ), item.name, item.number, total.value ),
			success: ( item ) => sprintf( label( 'skin_update_successful' ), item.name ),
			failure: ( item ) => ( item.message !== ''
				? sprintf( label( 'skin_update_failed_error' ), item.name, '<strong>' + escapeHtml( item.message ) + '</strong>' )
				: sprintf( label( 'skin_update_failed' ), item.name ) ),
			isExpanded: ( item ) => expanded.value.includes( item.key ),
			toggle: ( item ) => {
				expanded.value = expanded.value.includes( item.key ) ? expanded.value.filter( ( key ) => key !== item.key ) : [ ...expanded.value, item.key ];
			},
		};
	},
	template: `
		<div class="wp-admin-update-run">
			<p><InlineMarkup :html="label( 'skin_upgrade_start' )" /></p>
			<template v-for="item in shown" :key="item.key">
				<h2><InlineMarkup :html="heading( item )" /> <span :class="[ 'spinner', 'waiting-' + item.number ]" :style="{ display: item.phase === 'running' ? 'inline-block' : 'none' }"></span></h2>
				<template v-if="item.phase === 'failed'">
					<div v-if="item.log.length > 0" class="update-messages" :id="'progress-' + item.number"><p><template v-for="( line, index ) in item.log" :key="index"><br v-if="index > 0" /><InlineMarkup :html="line" /></template></p></div>
					<div class="notice notice-error error"><p><InlineMarkup :html="failure( item )" /></p></div>
				</template>
				<template v-else-if="item.phase === 'done'">
					<div class="updated js-update-details" :data-update-details="'progress-' + item.number">
						<p><InlineMarkup :html="success( item )" /> <button type="button" class="hide-if-no-js button-link js-update-details-toggle" :aria-expanded="isExpanded( item ) ? 'true' : 'false'" @click="toggle( item )">{{ moreDetails }}<span :class="[ 'dashicons', isExpanded( item ) ? 'dashicons-arrow-up' : 'dashicons-arrow-down' ]" aria-hidden="true"></span></button></p>
					</div>
					<div v-if="isExpanded( item )" class="update-messages" :id="'progress-' + item.number"><p><template v-for="( line, index ) in item.log" :key="index"><br v-if="index > 0" /><InlineMarkup :html="line" /></template></p></div>
				</template>
			</template>
			<template v-if="ended">
				<p><InlineMarkup :html="label( 'skin_upgrade_end' )" /></p>
				<CompleteActions :actions="completeActions" :href-of="hrefOf" @navigate="$emit( 'navigate', $event )" />
			</template>
		</div>
	`,
};
