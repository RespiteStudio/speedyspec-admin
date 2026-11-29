const text = ( value ) => ( typeof value === 'string' ? value : '' );

/**
 * A byline label ("Revision by %s") around the author's name: the text before and after `%s`.
 * Pure.
 *
 * @param {string} label The label.
 * @return {{before: string, after: string}} The parts.
 */
export function bylineParts( label ) {
	const value = text( label );
	const at = value.indexOf( '%s' );
	return at === -1 ? { before: value + ' ', after: '' } : { before: value.slice( 0, at ), after: value.slice( at + 2 ) };
}

/**
 * One side of Compare Revisions' meta (revisions.js's MetaFrom and MetaTo, the `revisions-meta`
 * template): "From:" or "To:", then the revision's author card (the avatar, 1x and 2x, when
 * WordPress gives its URLs; "Autosave by", "Current Revision by" or "Revision by" the author's
 * name; the time ago and the date), or "No previous revision." for a From with none. To has
 * Restore This Revision (Restore This Autosave for an autosave) when the revision has a
 * `restore` request; as classic's template, it is disabled for the current revision, while the
 * post is locked, and while a restore runs. All of it is text.
 *
 * Emits `restore( revision )`.
 */
export default {
	name: 'RevisionsMeta',
	props: {
		type: { type: String, required: true },
		revision: { type: Object, default: null },
		labels: { type: Object, required: true },
		locked: { type: Boolean, default: false },
		busy: { type: Boolean, default: false },
	},
	emits: [ 'restore' ],
	setup( props ) {
		const byline = () => {
			const revision = props.revision ?? {};
			if ( revision.autosave ) {
				return bylineParts( props.labels.autosaveBy );
			}
			return bylineParts( revision.current ? props.labels.currentBy : props.labels.revisionBy );
		};
		const avatar = () => text( props.revision?.author?.avatar );
		const avatar2x = () => {
			const url = text( props.revision?.author?.avatar2x );
			return url === '' ? null : url + ' 2x';
		};
		const restorable = () => props.type === 'to' && Boolean( props.revision?.restore?.route );
		return { byline, avatar, avatar2x, restorable, text };
	},
	template: `
		<div :class="[ 'diff-meta', 'diff-meta-' + type ]">
			<div class="diff-title">
				<strong :id="'diff-title-' + type">{{ text( type === 'from' ? labels.from : labels.to ) }}</strong>
				<template v-if="revision">
					<div :class="[ 'author-card', { autosave: revision.autosave } ]">
						<div>
							<img v-if="avatar()" :src="avatar()" :srcset="avatar2x()" alt="" class="avatar avatar-32 photo" width="32" height="32" />
							<div :id="type === 'to' ? 'diff-title-author' : null" class="author-info">
								<span class="byline">{{ byline().before }}<span class="author-name">{{ text( revision.author?.name ) }}</span>{{ byline().after }}</span>
								{{ ' ' }}<span class="time-ago">{{ text( revision.timeAgo ) }}</span>
								{{ ' ' }}<span class="date">({{ text( revision.dateShort ) }})</span>
							</div>
						</div>
					</div>
					<input
						v-if="restorable()"
						type="button"
						class="restore-revision button button-primary button-compact"
						:value="text( revision.autosave ? labels.restoreAutosave : labels.restoreRevision )"
						:disabled="locked || busy || revision.current === true"
						@click="$emit( 'restore', revision )"
					/>
				</template>
				<span v-else class="no-previous">{{ text( labels.noPrevious ) }}</span>
			</div>
		</div>
	`,
};
