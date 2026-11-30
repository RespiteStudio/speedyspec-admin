import { computed, ref, watch } from 'vue';
import InlineMarkup from '../../../kit/InlineMarkup.js';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const isButton = ( button ) => Boolean( button && typeof button.name === 'string' && typeof button.label === 'string' && button.request && typeof button.request.path === 'string' );

/** The classes submit_button() gives a core button: `button-primary regular` for the primary one. Pure. */
export const buttonClass = ( button ) => ( button?.primary ? 'button button-primary regular' : 'button' );

/**
 * One offer, as list_core_update() prints it for the offers and the hidden offers alike: its message
 * and notes as paragraphs, then `form.upgrade` with the buttons (`input.button`, classic's `name`
 * and id) and the hints. A button emits `press( button, event )`; while `busy` they are disabled.
 */
const OfferItem = {
	name: 'UpdateCoreOffer',
	components: { InlineMarkup },
	props: {
		offer: { type: Object, required: true },
		busy: { type: Boolean, default: false },
	},
	emits: [ 'press' ],
	setup( props ) {
		return {
			buttonClass,
			buttons: computed( () => list( props.offer?.buttons ).filter( isButton ) ),
			texts: ( value ) => list( value ).filter( ( item ) => typeof item === 'string' ),
		};
	},
	template: `
		<li>
			<p><InlineMarkup :html="offer.message ?? ''" /></p>
			<p v-for="( note, index ) in texts( offer.notes )" :key="'note-' + index"><InlineMarkup :html="note" /></p>
			<form method="post" name="upgrade" class="upgrade" @submit.prevent>
				<p><template v-for="button in buttons" :key="button.name"><input type="submit" :name="button.name" :id="button.name" :class="buttonClass( button )" :value="button.label" :disabled="busy" @click="$emit( 'press', button, $event )" />{{ ' ' }}</template></p>
				<p v-for="( hint, index ) in texts( offer.hints )" :key="'hint-' + index" class="hint"><InlineMarkup :html="hint" /></p>
			</form>
		</li>
	`,
};

/**
 * The offers of the core section of WordPress Updates, as core_upgrade_preamble(),
 * list_core_update() and dismissed_updates() print them: `h2.response`, the backup notice,
 * `ul.core-updates` with one `li` per offer (its message and notes as paragraphs, then
 * `form.upgrade` with the buttons as `input.button` with classic's `name` and id, and the hints),
 * the footer line, and the hidden offers behind `#show-dismissed`, whose list it toggles as the
 * screen's script does (the texts are WordPress's, `hiddenLabels`).
 *
 * WordPress decides every offer, text, button and request (`section`). A button emits
 * `press( button )`; while `busy` every button is disabled.
 */
export default {
	name: 'UpdateCoreSection',
	components: { InlineMarkup, OfferItem },
	props: {
		section: { type: Object, required: true },
		busy: { type: Boolean, default: false },
	},
	emits: [ 'press' ],
	setup( props, { emit } ) {
		const expanded = ref( false );
		const offers = computed( () => list( props.section?.offers ) );
		const hidden = computed( () => list( props.section?.hidden ) );
		const labels = computed( () => props.section?.hiddenLabels ?? {} );

		// Fresh data (a hidden offer brought back) shows the list closed, as a new classic page.
		watch( () => props.section, () => {
			expanded.value = false;
		} );

		function press( button, event ) {
			event?.preventDefault?.();
			if ( ! props.busy ) {
				emit( 'press', button );
			}
		}

		return {
			offers, hidden, labels, expanded, press,
			toggleHidden: () => {
				expanded.value = ! expanded.value;
			},
		};
	},
	template: `
		<h2 class="response">{{ section.heading }}</h2>
		<div v-if="typeof section.notice === 'string' && section.notice !== ''" class="notice notice-warning inline"><p><InlineMarkup :html="section.notice" /></p></div>
		<ul class="core-updates">
			<OfferItem v-for="offer in offers" :key="offer.key" :offer="offer" :busy="busy" @press="press" />
		</ul>
		<p v-if="typeof section.footer === 'string' && section.footer !== ''"><InlineMarkup :html="section.footer" /></p>
		<template v-if="hidden.length > 0">
			<p class="hide-if-no-js"><button type="button" class="button" id="show-dismissed" :aria-expanded="expanded ? 'true' : 'false'" @click="toggleHidden">{{ expanded ? labels.hide : labels.show }}</button></p>
			<ul id="dismissed-updates" class="core-updates dismissed" :style="{ display: expanded ? 'block' : 'none' }">
				<OfferItem v-for="offer in hidden" :key="offer.key" :offer="offer" :busy="busy" @press="press" />
			</ul>
		</template>
	`,
};
