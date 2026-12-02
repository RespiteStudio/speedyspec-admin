import { computed, reactive } from 'vue';
import InlineMarkup from '../../../kit/InlineMarkup.js';

const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );
const given = ( value ) => ( typeof value === 'string' && value !== '' ? value : null );

/**
 * The paragraphs of a notice WordPress gives as markup in paragraphs (the Apache `mod_rewrite`
 * notice, whose first `<p>` is never closed), each as inline markup; empty ones are left out.
 * Pure.
 *
 * @param {string|null} markup The markup.
 * @return {string[]} The paragraphs.
 */
export const paragraphsOf = ( markup ) => text( markup ).split( /<\/?p>/i ).map( ( part ) => part.trim() ).filter( ( part ) => part !== '' );

/**
 * Step 1 of Network Setup (network_step1()): the blocking notice when the form cannot be shown
 * (an active plugin, `DO_NOT_UPGRADE_GLOBAL_TABLES`), else the form in classic's markup: the
 * install's errors, the welcome texts, the Apache notice, the address choice (only when both kinds
 * are allowed), the custom `wp-content` warning, the server address (under its own heading for a
 * `www.` address), the network details (the fixed address kind and its reason, the title and the
 * email) and Install.
 *
 * The form's values start from the state's `defaults` and are the typed ones afterwards: a new
 * state (step 1 again, with the errors) keeps them. The errors' notice takes focus
 * programmatically (`tabindex="-1"`): the page moves focus there after such an answer. Install
 * emits `install` with the fields classic's form posts: `subdomain_install` (only with the
 * choice), `sitename` and `email`.
 */
export default {
	name: 'NetworkSetupStep1',
	components: { InlineMarkup },
	props: {
		state: { type: Object, required: true },
		texts: { type: Object, required: true },
		busy: { type: Boolean, default: false },
	},
	emits: [ 'install' ],
	setup( props, { emit } ) {
		const defaults = object( props.state.defaults ) ?? {};
		const values = reactive( {
			sitename: text( defaults.sitename ),
			email: text( defaults.email ),
			subdomain_install: defaults.subdomain_install === true,
		} );
		const addresses = computed( () => object( props.state.addresses ) ?? {} );
		const choice = computed( () => addresses.value.mode === 'choice' );
		const examples = computed( () => object( addresses.value.examples ) ?? {} );
		const fixed = computed( () => object( addresses.value.fixed ) );
		const notice = computed( () => object( props.state.blockedNotice ) );
		const apache = computed( () => object( props.state.apache ) );
		const errors = computed( () => ( Array.isArray( props.state.errors ) ? props.state.errors.filter( ( error ) => typeof error === 'string' ) : [] ) );
		const www = computed( () => object( props.state.www ) );

		function submit() {
			if ( props.busy ) {
				return;
			}
			emit( 'install', {
				...( choice.value ? { subdomain_install: values.subdomain_install } : {} ),
				sitename: values.sitename,
				email: values.email,
			} );
		}

		return {
			values, choice, examples, fixed, notice, apache, errors, www, submit, given,
			blocked: computed( () => given( props.state.blocked ) ),
			apacheParagraphs: computed( () => paragraphsOf( apache.value?.message ) ),
			apacheClass: computed( () => given( apache.value?.type ) ?? '' ),
			noticeClass: computed( () => ( notice.value?.type === 'warning' ? 'notice-warning' : 'error' ) ),
			// Each text WordPress gives, as a string ('' when it gives none).
			words: computed( () => Object.fromEntries( [ 'errorLabel', 'notCreated', 'welcome', 'fill', 'addressesHeading', 'addressesChoose', 'cannotChange', 'wildcard', 'subdomains', 'subdirectories', 'serverAddress', 'networkDetails', 'networkTitle', 'networkTitleDescription', 'adminEmail', 'adminEmailDescription', 'install' ].map( ( name ) => [ name, text( props.texts?.[ name ] ) ] ) ) ),
		};
	},
	template: `
		<template v-if="blocked">
			<div v-if="notice" :class="[ 'notice', noticeClass ]"><p><InlineMarkup :html="notice.message" /></p></div>
			<p v-if="given( state.blockedNote )">{{ state.blockedNote }}</p>
		</template>
		<form v-else method="post" @submit.prevent="submit">
			<div v-if="errors.length > 0" class="notice error" tabindex="-1"><p><strong>{{ words.errorLabel }}</strong> {{ words.notCreated }}</p><p v-for="( error, index ) in errors" :key="index"><InlineMarkup :html="error" /></p></div>
			<p>{{ words.welcome }}</p>
			<p><InlineMarkup :html="words.fill" /></p>
			<div v-if="apache" :class="[ 'notice', apacheClass, 'inline' ]"><p v-for="( paragraph, index ) in apacheParagraphs" :key="index"><InlineMarkup :html="paragraph" /></p></div>
			<template v-if="choice">
				<h2>{{ words.addressesHeading }}</h2>
				<p>{{ words.addressesChoose }} <strong>{{ words.cannotChange }}</strong></p>
				<p>{{ words.wildcard }}</p>
				<table class="form-table" role="presentation">
					<tr>
						<th><label><input type="radio" name="subdomain_install" value="1" :checked="values.subdomain_install" @change="values.subdomain_install = true" /> {{ words.subdomains }}</label></th>
						<td><InlineMarkup :html="examples.subdomain" /></td>
					</tr>
					<tr>
						<th><label><input type="radio" name="subdomain_install" value="0" :checked="! values.subdomain_install" @change="values.subdomain_install = false" /> {{ words.subdirectories }}</label></th>
						<td><InlineMarkup :html="examples.subdirectory" /></td>
					</tr>
				</table>
			</template>
			<div v-if="given( state.subdirectoryWarning )" class="notice error inline"><p><InlineMarkup :html="state.subdirectoryWarning" /></p></div>
			<template v-if="www">
				<h2>{{ words.serverAddress }}</h2>
				<p><InlineMarkup :html="www.message" /></p>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row">{{ words.serverAddress }}</th>
						<td><InlineMarkup :html="state.serverAddress" /></td>
					</tr>
				</table>
			</template>
			<h2>{{ words.networkDetails }}</h2>
			<table class="form-table" role="presentation">
				<tr v-if="fixed">
					<th scope="row">{{ fixed.label }}</th>
					<td><InlineMarkup :html="fixed.message" /><template v-if="given( fixed.warning )">{{ ' ' }}<strong><InlineMarkup :html="fixed.warning" /></strong></template></td>
				</tr>
				<tr v-if="! www">
					<th scope="row">{{ words.serverAddress }}</th>
					<td><InlineMarkup :html="state.serverAddress" /></td>
				</tr>
				<tr>
					<th scope="row"><label for="sitename">{{ words.networkTitle }}</label></th>
					<td>
						<input name="sitename" id="sitename" type="text" size="45" aria-describedby="sitename-desc" :value="values.sitename" @input="values.sitename = $event.target.value" />
						<p class="description" id="sitename-desc">{{ words.networkTitleDescription }}</p>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="email">{{ words.adminEmail }}</label></th>
					<td>
						<input name="email" id="email" type="text" size="45" aria-describedby="email-desc" :value="values.email" @input="values.email = $event.target.value" />
						<p class="description" id="email-desc">{{ words.adminEmailDescription }}</p>
					</td>
				</tr>
			</table>
			<p class="submit"><input type="submit" name="submit" id="submit" class="button button-primary" :value="words.install" :disabled="busy" /></p>
		</form>
	`,
};
