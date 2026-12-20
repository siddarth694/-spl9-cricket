import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {coherentScore,createSpectatorMetrics} from './src/utils/spectatorMetrics.js';
const m={id:'a',scoringVersion:2};
assert(coherentScore(m,{matchId:'a',version:2}));assert(!coherentScore(m,{matchId:'a',version:1}));assert(!coherentScore(m,{matchId:'b',version:2}));assert(!coherentScore(m,null));assert(coherentScore({id:'a'},null));
const t=createSpectatorMetrics();t.start();t.record({a:1},true);t.record(null,false);assert.deepEqual(t.snapshot(),{subscriptions:1,serverDocuments:1,cachedDocuments:1,approximateJsonBytes:7});
const main=readFileSync('src/main.jsx','utf8');assert(main.indexOf('if (route) return')<main.indexOf('<AuctionProvider>'));
const page=readFileSync('src/pages/IsolatedSpectator.jsx','utf8');assert(!/useAuction|useMatches|useTournament|runTransaction|setDoc/.test(page));
console.log('Phase 22.2: coherence, metrics and isolated route checks passed');
