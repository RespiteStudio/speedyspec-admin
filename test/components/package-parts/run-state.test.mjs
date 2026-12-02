// The bulk skin's per-item progress (package-parts/run-state.js), a pure core: the jobs in order,
// each queued, then running, then done or failed with its log and message; dropped jobs leave the
// run; the run has ended when every item has.
import { expect, test } from '@jest/globals';
import { begun, runState, settled, summary, withoutItems } from '../../../site/components/core/package-parts/run-state.js';

const two = () => runState( [ { key: 'a', name: 'A' }, { key: 'b', name: 'B' } ] );

test( 'runState: one queued item per job, in order; a job without a key or with a key given twice is left out', () => {
	expect( runState( [ { key: 'a', name: 'A' }, { name: 'none' }, { key: 'a', name: 'again' }, { key: 'b' } ] ) ).toEqual( { items: [
		{ key: 'a', name: 'A', phase: 'queued', log: [], message: '' },
		{ key: 'b', name: '', phase: 'queued', log: [], message: '' },
	] } );
} );

test( 'begun: a queued item runs; any other change gives the same state', () => {
	const state = begun( two(), 'a' );
	expect( state.items.map( ( item ) => item.phase ) ).toEqual( [ 'running', 'queued' ] );
	expect( begun( state, 'a' ) ).toBe( state );
	expect( begun( state, 'missing' ) ).toBe( state );
} );

test( 'settled: done with its log, or failed with its log and message; an ended item stays as it ended', () => {
	let state = settled( begun( two(), 'a' ), 'a', { ok: true, log: [ 'Line.', 3, '' ] } );
	state = settled( begun( state, 'b' ), 'b', { ok: false, log: [ 'Downloading…' ], message: 'No such package.' } );
	expect( state.items.map( ( { phase, log, message } ) => [ phase, log, message ] ) ).toEqual( [ [ 'done', [ 'Line.' ], '' ], [ 'failed', [ 'Downloading…' ], 'No such package.' ] ] );
	expect( settled( state, 'a', { ok: false, message: 'late' } ) ).toBe( state );
} );

test( 'withoutItems: the dropped items leave the run', () => {
	expect( withoutItems( two(), [ 'b' ] ).items.map( ( item ) => item.key ) ).toEqual( [ 'a' ] );
	const state = two();
	expect( withoutItems( state, [ 'missing' ] ) ).toBe( state );
} );

test( 'summary: the counts, and ended once every item has ended (never for an empty run)', () => {
	const done = settled( begun( two(), 'a' ), 'a', { ok: true } );
	expect( summary( done ) ).toEqual( { total: 2, done: 1, failed: 0, ended: false } );
	expect( summary( settled( begun( done, 'b' ), 'b', { ok: false } ) ) ).toEqual( { total: 2, done: 1, failed: 1, ended: true } );
	expect( summary( runState( [] ) ).ended ).toBe( false );
} );
