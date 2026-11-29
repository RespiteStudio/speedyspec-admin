import { computed, inject, onBeforeUnmount, ref, watch } from 'vue';
import api from '@wp-admin/api';
import InlineMarkup from '../../kit/InlineMarkup.js';
import { adminHref } from './dashboard-parts/links.js';
import { DieError, brokenText, usePageActions, usePageChrome } from './list-table-parts/page-chrome.js';

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );

/** Appends `value` to `params` under `name`, a list as `name[]` and an object as `name[key]`. */
function appendParam( params, name, value ) {
	if ( value === null || value === undefined ) {
		return;
	}
	if ( Array.isArray( value ) ) {
		for ( const entry of value ) {
			appendParam( params, name + '[]', entry );
		}
		return;
	}
	if ( typeof value === 'object' ) {
		for ( const [ key, entry ] of Object.entries( value ) ) {
			appendParam( params, name + '[' + key + ']', entry );
		}
		return;
	}
	params.append( name, String( value ) );
}

/**
 * The route of a DELETE request with its body in the query: `api.del()` sends no body, so each
 * field rides in the route, a list as `name[]` and an object as `name[key]`, as PHP reads a query
 * string into the request's parameters. Pure.
 *
 * @param {{route: string, body: object}} request The request WordPress described.
 * @return {string} The route.
 */
export function deleteRoute( request ) {
	const params = new URLSearchParams();
	for ( const [ name, value ] of Object.entries( object( request?.body ) ?? {} ) ) {
		appendParam( params, name, value );
	}
	const qs = params.toString();
	const route = String( request?.route ?? '' );
	return qs ? route + ( route.includes( '?' ) ? '&' : '?' ) + qs : route;
}

/** The request of the data when it can be sent: a `POST` or a `DELETE` with a route. Pure. */
export const sendable = ( request ) => ( request && typeof request.route === 'string' && request.route !== '' && ( request.method === 'POST' || request.method === 'DELETE' ) ? request : null );

/**
 * Default implementation of core/sites-confirm: the confirmations of All Sites
 * (wp-admin/network/sites.php `action=confirm`) in their classic markup: the form with the
 * warning (`div.notice.notice-warning.inline`), the message, for the bulk Delete the list of sites
 * (`ul.ul-disc`), the button (`#submit`) and Cancel.
 *
 * WordPress decides the texts, the button, the request and where it leads; the page sends the
 * data's request (a DELETE's body in its query, deleteRoute()), follows the answer, and opens the
 * data's `back` for Cancel. A failed request is WordPress's message in a page notice that takes
 * the focus. Addresses are text; the message is inline markup (kit/InlineMarkup).
 */
export default {
	name: 'SitesConfirm',
	components: { InlineMarkup, DieError },
	props: {
		data: { type: Object, required: true },
		page: { type: Object, required: true },
	},
	emits: [ 'saved' ],
	setup( props, { emit } ) {
		const { pageFailed } = usePageChrome( props );
		const { failed, follow } = usePageActions( { pathname: '/wp-admin/network/sites.php' } );
		const router = inject( 'router', null );

		const refusal = computed( () => object( props.data?.refusal ) );
		const request = computed( () => sendable( object( props.data?.request ) ) );
		const sites = computed( () => ( Array.isArray( props.data?.sites ) ? props.data.sites.filter( ( site ) => site && Number.isInteger( site.id ) ) : null ) );
		const backHref = computed( () => adminHref( typeof props.data?.back === 'string' ? props.data.back : '' ) );
		const sending = ref( false );
		let generation = 0;

		async function confirm() {
			const given = request.value;
			if ( sending.value || ! given ) {
				return;
			}
			const sent = generation;
			sending.value = true;
			let answer;
			try {
				answer = given.method === 'DELETE' ? await api.del( deleteRoute( given ) ) : await api.post( given.route, object( given.body ) ?? {} );
			} catch ( error ) {
				if ( sent === generation ) {
					sending.value = false;
					await failed( error, 'Could not confirm the action:' );
				}
				return;
			}
			if ( sent !== generation ) {
				return;
			}
			sending.value = false;
			emit( 'saved', answer );
			await follow( answer );
		}

		/** Cancel: the list the confirmation came from, through the router. */
		function cancel( event ) {
			if ( ! backHref.value ) {
				return;
			}
			event?.preventDefault?.();
			if ( router?.navigate ) {
				router.navigate( backHref.value );
			} else {
				globalThis.location?.assign?.( backHref.value );
			}
		}

		watch( () => props.data, () => {
			generation++;
			sending.value = false;
		} );
		onBeforeUnmount( () => {
			generation++;
		} );

		return {
			pageFailed, refusal, request, sites, backHref, sending, confirm, cancel, list,
			failedText: computed( () => brokenText() ),
			message: computed( () => ( typeof props.data?.message?.markup === 'string' ? props.data.message.markup : '' ) ),
			warning: computed( () => ( typeof props.data?.warning === 'string' && props.data.warning !== '' ? props.data.warning : null ) ),
		};
	},
	template: `
		<p v-if="pageFailed" class="wp-admin-sites-confirm-failed">{{ failedText }}</p>
		<DieError v-else-if="refusal" :error="refusal" classes="wp-admin-sites-confirm-error" />
		<div v-else class="wp-admin-sites-confirm">
			<form method="post" @submit.prevent="confirm">
				<div v-if="warning" class="notice notice-warning inline"><p>{{ warning }}</p></div>
				<p><InlineMarkup :html="message" /></p>
				<ul v-if="sites" class="ul-disc">
					<li v-for="site in sites" :key="site.id">{{ site.address ?? '' }}</li>
				</ul>
				<p class="submit"><input type="submit" name="submit" id="submit" class="button button-primary" :value="data.button ?? ''" :disabled="sending || ! request" />{{ ' ' }}<a v-if="backHref" :href="backHref" class="button" @click="cancel">{{ $__( 'Cancel', 'default' ) }}</a></p>
			</form>
		</div>
	`,
};
