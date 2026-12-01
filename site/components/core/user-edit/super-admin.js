/**
 * The Super Admin row of the network admin's Edit User, in user-edit.php's markup
 * (`tr.user-super-admin-wrap`, user-edit.php:494-504): the `#super_admin` box, checked when the
 * user is a super admin, with the label WordPress gives (`superAdmin.label`). WordPress decides
 * whether the row shows (`data.superAdmin`, null outside the network admin, on one's own profile
 * and with a `$super_admins` global) and whether a change is saved; the row only edits
 * `values.super_admin`, which the save posts as `super_admin: '1'` when checked (form-state.js).
 * It is a row of the Name table, after the Role row, as classic prints it.
 */
export default {
	name: 'UserEditSuperAdmin',
	props: {
		superAdmin: { type: Object, required: true },
		values: { type: Object, required: true },
	},
	template: `
		<tr class="user-super-admin-wrap">
			<th>{{ $__( 'Super Admin', 'default' ) }}</th>
			<td>
				<p><label><input type="checkbox" id="super_admin" name="super_admin" :checked="values.super_admin" @change="values.super_admin = $event.target.checked" /> {{ superAdmin.label ?? '' }}</label></p>
			</td>
		</tr>
	`,
};
