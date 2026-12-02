import { computed, onBeforeUnmount, shallowRef } from 'vue';
import api from '@wp-admin/api';
import InlineMarkup from '../../kit/InlineMarkup.js';
import LegacyHtml from '../../kit/LegacyHtml.js';
import { DieError, brokenText, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import { initial, failureOf, next, running } from './network-upgrade/loop.js';

const ROUTE = 'wp-admin/v1/';
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );
const given = ( value ) => ( typeof value === 'string' && value !== '' ? value : null );

/**
 * Default implementation of core/network-upgrade: Upgrade Network of the network admin
 * (wp-admin/network/upgrade.php) in its classic markup. Before the upgrade: "Database Update
 * Required" and its message when WordPress says the network needs it, the patience text, the
 * Upgrade Network button, then what plugins print on {@see 'wpmu_upgrade_page'} (kit/LegacyHtml,
 * with its scripts). Once it runs: the list of the sites requested (their URLs as text), then
 * "All done!", or classic's warning when a site failed (inline markup), or "Next Sites" after a
 * request that got no answer. The body has the classes WordPress names while it is shown.
 *
 * The loop is network-upgrade/loop.js, a pure reducer; this page only posts what it says:
 * `{ offset: 0 }` on Upgrade Network, then each answer's next offset to the data's
 * `request.route` (it carries `context=network`) until an answer is done or fails. A request with
 * no answer is said in a page notice (WordPress's message), and Next Sites posts the same offset
 * again. Nothing more is posted once the page is gone.
 *
 * `data.refusal` shows the classic screen's message instead of the page.
 */
export default {
	name: 'NetworkUpgrade',
	components: { InlineMarkup, LegacyHtml, DieError },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	setup( props ) {
		const { pageFailed } = usePageChrome( props );
		const { failed } = usePageActions( { pathname: '/wp-admin/network/upgrade.php' } );
		const refusal = computed( () => object( props.data?.refusal ) );
		// Each text and label WordPress gives, as text ('' when it gives none).
		const textsOf = ( value, names ) => Object.fromEntries( names.map( ( name ) => [ name, text( object( value )?.[ name ] ) ] ) );
		const texts = computed( () => textsOf( props.data?.texts, [ 'updateHeading', 'updateMessage', 'patience' ] ) );
		const labels = computed( () => textsOf( props.data?.labels, [ 'upgrade', 'done', 'next' ] ) );
		const route = computed( () => given( object( props.data?.request )?.route ) );

		const state = shallowRef( null ); // null until Upgrade Network is pressed.
		const busy = shallowRef( false );
		let gone = false;
		onBeforeUnmount( () => {
			gone = true;
		} );

		async function run() {
			if ( busy.value || ! route.value ) {
				return;
			}
			busy.value = true;
			try {
				while ( ! gone && running( state.value ) ) {
					let answer;
					try {
						answer = await api.post( ROUTE + route.value, { offset: state.value.offset } );
					} catch ( reason ) {
						answer = failureOf( reason );
						if ( ! answer && ! gone ) {
							failed( reason, 'Could not upgrade the network\'s sites:' );
						}
					}
					if ( ! gone ) {
						state.value = next( state.value, answer );
					}
				}
			} finally {
				busy.value = false;
			}
		}

		function start() {
			state.value = initial();
			return run();
		}

		function resume() {
			state.value = { ...state.value, stalled: false };
			return run();
		}

		return {
			pageFailed, refusal, state, busy, start, resume, texts, labels,
			failedText: computed( () => brokenText() ),
			needsUpdate: computed( () => props.data?.needsUpdate === true ),
			pluginHtml: computed( () => given( props.data?.pluginHtml ) ),
			canStart: computed( () => route.value !== null ),
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-network-upgrade-failed">{{ failedText }}</p>
		<DieError v-else-if="refusal" :error="refusal" classes="wp-admin-network-upgrade-error" />
		<div v-else-if="! state" class="wp-admin-network-upgrade">
			<template v-if="needsUpdate">
				<h2>{{ texts.updateHeading }}</h2>
				<p>{{ texts.updateMessage }}</p>
			</template>
			<p>{{ texts.patience }}</p>
			<p><button type="button" class="button button-primary" :disabled="! canStart" @click="start">{{ labels.upgrade }}</button></p>
			<LegacyHtml v-if="pluginHtml" :html="pluginHtml" />
		</div>
		<div v-else class="wp-admin-network-upgrade" :aria-busy="busy ? 'true' : 'false'">
			<ul v-if="state.sites.length > 0">
				<li v-for="( site, index ) in state.sites" :key="index">{{ site.url }}</li>
			</ul>
			<div v-if="state.failure" class="notice notice-error inline wp-admin-network-upgrade-failure"><p><InlineMarkup :html="state.failure" /></p></div>
			<p v-else-if="state.done" class="wp-admin-network-upgrade-done">{{ labels.done }}</p>
			<p v-else-if="state.stalled && ! busy"><button type="button" class="button wp-admin-network-upgrade-next" @click="resume">{{ labels.next }}</button></p>
		</div>
	`,
};
