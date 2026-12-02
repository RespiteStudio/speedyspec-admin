import { computed } from 'vue';
import InlineMarkup from '../../../kit/InlineMarkup.js';
import { safeUrl } from '../../../kit/url.js';

const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const object = ( value ) => ( value && typeof value === 'object' && ! Array.isArray( value ) ? value : null );
const given = ( value ) => ( typeof value === 'string' && value !== '' ? value : null );

/**
 * Step 2 of Network Setup (network_step2()) in classic's markup: the install's error (the wildcard
 * DNS warning); the texts of the step's origin (`reference` on a network, the existing-network
 * warning and note on a single site with network tables, none after the install); "Enabling the
 * Network" with the caution when WordPress gives one; then the steps: the `wp-config.php` rules,
 * the missing authentication keys, and the `web.config` or `.htaccess` rules (or, for nginx, the
 * link to its documentation), each rule block in a read-only textarea with its label; and the
 * Log In link off a network.
 *
 * The rules, salts and paths are text; instructions, labels and notices inline markup.
 */
export default {
	name: 'NetworkSetupStep2',
	components: { InlineMarkup },
	props: {
		state: { type: Object, required: true },
		texts: { type: Object, required: true },
	},
	setup( props ) {
		const wpconfig = computed( () => object( props.state.wpconfig ) ?? {} );
		const keys = computed( () => object( props.state.keysMissing ) );
		const server = computed( () => text( props.state.server ) );
		const rulesId = computed( () => given( props.state.serverRulesId ) ?? ( server.value === 'iis' ? 'network-webconfig-rules' : 'network-htaccess-rules' ) );
		const serverRules = computed( () => text( props.state.serverRules ) );
		return {
			wpconfig, keys, server, rulesId, serverRules, given,
			origin: computed( () => text( props.state.origin ) ),
			// IIS's textarea has 20 rows; .htaccess's one more than its line breaks (network_step2()).
			serverRows: computed( () => ( server.value === 'iis' ? 20 : serverRules.value.split( '\n' ).length ) ),
			keysRows: computed( () => ( Number.isInteger( keys.value?.count ) ? keys.value.count : null ) ),
			loginUrl: computed( () => ( given( props.state.loginUrl ) ? safeUrl( props.state.loginUrl ) : null ) ),
			// Each text WordPress gives, as a string ('' when it gives none).
			words: computed( () => Object.fromEntries( [ 'reference', 'existingWarning', 'existingNote', 'enablingHeading', 'enablingIntro', 'keysAdd', 'keysLabel', 'subdirectoryWarning', 'loginNote', 'logIn' ].map( ( name ) => [ name, text( props.texts?.[ name ] ) ] ) ) ),
		};
	},
	template: `
		<div v-if="given( state.error )" class="notice error"><p><InlineMarkup :html="state.error" /></p></div>
		<p v-if="origin === 'reference'">{{ words.reference }}</p>
		<template v-else-if="origin === 'existing'">
			<div class="notice error"><p><InlineMarkup :html="words.existingWarning" /></p></div>
			<p>{{ words.existingNote }}</p>
		</template>
		<template v-if="given( state.caution )">
			<h2>{{ words.enablingHeading }}</h2>
			<p>{{ words.enablingIntro }}</p>
			<div class="notice notice-warning inline"><p><InlineMarkup :html="state.caution" /></p></div>
		</template>
		<ol>
			<li>
				<p id="network-wpconfig-rules-description"><InlineMarkup :html="wpconfig.instruction" /></p>
				<p class="configuration-rules-label"><label for="network-wpconfig-rules"><InlineMarkup :html="wpconfig.label" /></label></p>
				<textarea id="network-wpconfig-rules" class="code" readonly="readonly" cols="100" rows="7" aria-describedby="network-wpconfig-rules-description" :value="wpconfig.rules ?? ''"></textarea>
				<template v-if="keys">
					<p id="network-wpconfig-authentication-description"><InlineMarkup :html="keys.description" /> {{ words.keysAdd }}</p>
					<p class="configuration-rules-label"><label for="network-wpconfig-authentication">{{ words.keysLabel }}</label></p>
					<textarea id="network-wpconfig-authentication" class="code" readonly="readonly" cols="100" :rows="keysRows" aria-describedby="network-wpconfig-authentication-description" :value="keys.salts ?? ''"></textarea>
				</template>
			</li>
			<li v-if="server === 'nginx'"><p><InlineMarkup :html="state.serverInstruction" /></p></li>
			<li v-else>
				<p :id="rulesId + '-description'"><InlineMarkup :html="state.serverInstruction" /></p>
				<p v-if="state.subdirectoryWarning === true"><strong>{{ words.subdirectoryWarning }}</strong></p>
				<p class="configuration-rules-label"><label :for="rulesId"><InlineMarkup :html="state.serverLabel" /></label></p>
				<textarea :id="rulesId" class="code" readonly="readonly" cols="100" :rows="serverRows" :aria-describedby="rulesId + '-description'" :value="serverRules"></textarea>
			</li>
		</ol>
		<p v-if="loginUrl">{{ words.loginNote }} <a :href="loginUrl">{{ words.logIn }}</a></p>
	`,
};
