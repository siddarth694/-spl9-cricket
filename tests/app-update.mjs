import assert from 'node:assert/strict';
import {validateManifest,releaseRoot,scoringRoute} from '../src/features/appUpdate/policy.js';
const m={schema:1,versionCode:2,minimumVersionCode:1,versionName:'6.0',url:releaseRoot+'spl-v6.0/SPL.apk',sha256:'a'.repeat(64),bytes:100,notes:['Test']};
assert.equal(validateManifest(m),m);
for(const change of [{url:'https://evil.example/SPL.apk'},{sha256:'bad'},{minimumVersionCode:3},{bytes:0},{versionCode:1.5},{notes:[{}]},{versionName:'../bad'}])assert.throws(()=>validateManifest({...m,...change}));
for(const p of ['/matches/a/scoring','/matches/a/setup','/scoring-demo'])assert(scoringRoute(p));
for(const p of ['/','/matches/a/live','/settings'])assert(!scoringRoute(p));
console.log('App update policy assertions passed');
