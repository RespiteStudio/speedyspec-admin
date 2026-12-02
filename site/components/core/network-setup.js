import { computed, nextTick, shallowRef, watch } from 'vue';
import api from '@wp-admin/api';
import InlineMarkup from '../../kit/InlineMarkup.js';
import { brokenText, contextRoute, failureText, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';
import NetworkSetupStep1 from './network-setup/step1.js';
import NetworkSetupStep2 from './network-setup/step2.js';

const ROUTE = 'wp-admin/v1/';
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );
const given = ( value ) => ( typeof value === 'string' && value !== '' ? value : null );

/**
 * The text of a markup message (the install route's refusals carry `<strong>`, `<code>` and
 * links), for a page notice, which shows text. Without a DOMParser the message is kept as it is.
 *
 * @param {string} message The message.
 * @return {string} Its text.
 */
function plainText( message ) {
	if ( typeof globalThis.DOMParser !== 'function' || ! /</.test( message ) ) {
		return message;
	}
	return new globalThis.DOMParser().parseFromString( message, 'text/html' ).body.textContent ?? message;
}

/**
 * Default implementation of core/network-setup: Network Setup, wp-admin/network.php in a site's
 * admin (Tools > Network Setup, which creates a network) and wp-admin/network/setup.php in the
 * network admin (Settings > Network Setup, the configuration for reference), in classic's markup.
 * The body has the classes WordPress names while it is shown.
 *
 * WordPress decides the step and everything on it (network-setup/step1.js, step2.js). Step 1's
 * Install posts the form's fields to the data's `installRoute` and shows the answer, the page
 * data of the step classic prints next: step 2 after the install, or step 1 again with the
 * errors, the typed values kept. Classic loads a new page for either: a step change moves focus to
 * the host's heading, and step 1 again says its errors and focuses their notice. A request with no
 * such answer says WordPress's message (as text) in a page notice, and the form stays as typed.
 *
 * `data.refusal` shows the classic screen's message (inline markup) instead of the page.
 */
export default {
	name: 'NetworkSetup',
	components: { InlineMarkup, NetworkSetupStep1, NetworkSetupStep2 },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	setup( props ) {
		const { pageFailed } = usePageChrome( props );
		const { failed, speak } = usePageActions( { pathname: '/wp-admin/network.php', failureText: ( reason ) => plainText( failureText( reason ) ) } );

		// The data shown: the router's, then an install's answer.
		const shown = shallowRef( props.data );
		watch( () => props.data, ( data ) => {
			shown.value = data;
		} );
		const busy = shallowRef( false );
		const pageEl = shallowRef( null );

		async function install( fields ) {
			const route = given( shown.value?.installRoute );
			if ( busy.value || ! route ) {
				return;
			}
			busy.value = true;
			try {
				const answer = await api.post( contextRoute( ROUTE + route, given( shown.value?.context ) ?? 'site' ), fields );
				if ( object( answer ) && ( answer.step === 1 || answer.step === 2 ) ) {
					const before = shown.value.step;
					shown.value = answer;
					if ( answer.step !== before ) {
						// Classic prints the next step on a new page: the reader starts at its top.
						await nextTick();
						globalThis.document?.querySelector?.( '#wp-admin-page > h1' )?.focus?.();
					} else {
						// Classic prints step 1 again with its errors on a new page: the errors are said and focused.
						await nextTick();
						const notice = pageEl.value?.querySelector?.( 'form > .notice.error' );
						if ( notice ) {
							speak( [ ...notice.querySelectorAll( 'p' ) ].map( ( paragraph ) => paragraph.textContent.trim() ).join( ' ' ) );
							notice.focus?.();
						}
					}
				} else {
					failed( null, 'Could not create the network:' );
				}
			} catch ( reason ) {
				failed( reason, 'Could not create the network:' );
			} finally {
				busy.value = false;
			}
		}

		return {
			pageFailed, shown, busy, install, pageEl,
			failedText: computed( () => brokenText() ),
			refusal: computed( () => object( shown.value?.refusal ) ),
			step: computed( () => shown.value?.step ),
			state: computed( () => object( shown.value?.state ) ?? {} ),
			texts: computed( () => object( shown.value?.texts ) ?? {} ),
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-network-setup-failed">{{ failedText }}</p>
		<div v-else-if="refusal" class="wp-admin-network-setup-error"><p><InlineMarkup :html="refusal.message" /></p></div>
		<div v-else ref="pageEl" class="wp-admin-network-setup" :aria-busy="busy ? 'true' : 'false'">
			<NetworkSetupStep1 v-if="step === 1" :state="state" :texts="texts" :busy="busy" @install="install" />
			<NetworkSetupStep2 v-else-if="step === 2" :state="state" :texts="texts" />
		</div>
	`,
};
