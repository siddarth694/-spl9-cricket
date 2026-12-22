import assert from 'node:assert/strict';
import {rememberMatchPreview,readMatchPreview} from '../src/utils/liveMatchPreview.js';
const m={id:'m1',tournamentId:'season9',version:2};
rememberMatchPreview(m,1000);
assert.deepEqual(readMatchPreview('season9','m1',1001),{match:m,score:null,live:false});
assert.equal(readMatchPreview('season10','m1',1001),null);
assert.equal(readMatchPreview('season9','m2',1001),null);
assert.equal(readMatchPreview('season9','m1',61001),null);
console.log('PASS: preview reuse, season isolation, match isolation, expiry, unconfirmed status');
