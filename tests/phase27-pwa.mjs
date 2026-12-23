import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {publicLiveEntry,savePublicMatch,readSavedMatch} from '../src/utils/pwa.js';
const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
const match={id:'m',tournamentId:'season9',scoringVersion:1,compactLive:{version:1,json:JSON.stringify({regularSession:{events:[],state:{matchId:'m',innings:[{extras:{},deliveries:[],batting:{},bowling:{}}]}}})},privateField:'not saved'};
assert(publicLiveEntry({hash:'#/matches/m/live?x=1'}));assert(!publicLiveEntry({hash:'#/matches/m/scoring'}));
savePublicMatch(match,storage,123);const saved=readSavedMatch('season9','m',storage);assert(saved);assert.equal(saved.live,false);assert.equal(saved.savedAt,123);assert.equal(saved.match.privateField,undefined);assert.equal(readSavedMatch('season10','m',storage),null);assert.equal(readSavedMatch('season9','other',storage),null);
const manifest=JSON.parse(readFileSync('public/manifest.webmanifest','utf8'));assert.equal(manifest.scope,'./');assert.equal(manifest.display,'standalone');for(const i of manifest.icons){const b=readFileSync('public/'+i.src);assert.equal(b.readUInt32BE(16),Number(i.sizes.split('x')[0]));assert.equal(b.readUInt32BE(20),Number(i.sizes.split('x')[1]));}
const config=readFileSync('vite.config.js','utf8');assert(!config.includes('skipWaiting'));assert(config.includes('spl-scoring-sw.js'));console.log('PASS: public route isolation, saved score scope and status, manifest icon dimensions, no forced worker activation');
