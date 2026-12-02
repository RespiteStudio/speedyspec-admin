import { ref, watch } from 'vue';

/*
 * The add form of the request pages (export-personal-data.php:111-147, erase-personal-data.php),
 * in its classic markup.
 */

const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );

/**
 * `form.wp-privacy-request-form`: its heading, the username or email field
 * (`#username_or_email_for_privacy_request`, required), the confirmation checkbox
 * (`#send_confirmation_email`, checked) and Send Request (`#submit`). The texts are the data's
 * (`form`). The browser's own check of the required field runs before the form is submitted.
 *
 * Props: `form` (the texts), `resets` (a number the page raises to clear the form after an
 * answer, as the classic screen comes back empty) and `sending` (a send is on its way: Send
 * Request is marked disabled and a second submit, a double Enter say, sends nothing). Emits
 * `send( { user, confirm } )`.
 */
export default {
	name: 'PrivacyRequestAddForm',
	props: {
		form: { type: Object, required: true },
		resets: { type: Number, default: 0 },
		sending: { type: Boolean, default: false },
	},
	emits: [ 'send' ],
	setup( props, { emit } ) {
		const user = ref( '' );
		const confirm = ref( true );
		watch( () => props.resets, () => {
			user.value = '';
			confirm.value = true;
		} );
		return {
			user, confirm, text,
			submit: () => {
				if ( ! props.sending ) {
					emit( 'send', { user: user.value, confirm: confirm.value } );
				}
			},
		};
	},
	template: `
		<form method="post" class="wp-privacy-request-form" @submit.prevent="submit">
			<h2>{{ text( form.heading ) }}</h2>
			<div class="wp-privacy-request-form-field">
			<table class="form-table">
				<tr>
					<th scope="row">
						<label for="username_or_email_for_privacy_request">{{ text( form.userLabel ) }}</label>
					</th>
					<td>
						<input type="text" required class="regular-text ltr" id="username_or_email_for_privacy_request" name="username_or_email_for_privacy_request" v-model="user" />
					</td>
				</tr>
				<tr>
					<th scope="row">
						{{ text( form.confirmHeading ) }}
					</th>
					<td>
						<input type="checkbox" name="send_confirmation_email" id="send_confirmation_email" value="1" v-model="confirm" />
						<label for="send_confirmation_email">{{ text( form.confirmLabel ) }}</label>
					</td>
				</tr>
			</table>
			<p class="submit">
				<input type="submit" name="submit" id="submit" :class="[ 'button', { disabled: sending } ]" :aria-disabled="sending ? 'true' : null" :value="text( form.submit )" />
			</p>
			</div>
		</form>
	`,
};
