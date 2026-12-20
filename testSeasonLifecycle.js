import assert from "node:assert/strict";
import {configureSeasons, nextSeasonNumber, prepareNextAuction, SEASON_NUMBER, SEASON_WRITABLE, SEASON_CATALOG} from "./src/utils/season.js";

const active = {id:"season9", number:9,status:"active"};
const draft = {id:"season10",number:10,status:"draft"};
const ready = {...draft,status:"upcoming"};
configureSeasons([]);
assert.equal(nextSeasonNumber(),10);
configureSeasons([active,draft],"10");
assert.equal(SEASON_NUMBER,9);
assert.equal(SEASON_WRITABLE,true);
assert.throws(()=>nextSeasonNumber());
configureSeasons([active,ready],"10");
assert.equal(SEASON_NUMBER,10);
assert.equal(SEASON_WRITABLE,false);
assert.equal(SEASON_CATALOG.length,2);
configureSeasons([{...active,status:"archived"},{...ready,status:"active"}],"9");
assert.equal(SEASON_NUMBER,9);
assert.equal(SEASON_WRITABLE,false);
assert.equal(nextSeasonNumber(),11);
assert.throws(()=>configureSeasons([active,{...draft,number:11,id:"season11"}]));
assert.throws(()=>configureSeasons([active,draft,ready]));
assert.throws(()=>configureSeasons([{...active,status:"archived"},draft]));
const original = {settings:{season:9,minSquadSize:15,maxSquadSize:22,basePrices:{Bowler:1}},
    teams:[{id:1,name:"Old Team",budget:3000}],
    players:["Sold","Retained","Unsold","Available"].map((status,i)=>({id:"p"+i,name:"Player "+i,role:"Bowler",status,teamId:1,soldPoints:40})),
    transactions:[{id:"t1",playerId:"p0",points:40,teamId:1}]};
const before=JSON.stringify(original);
const newData=prepareNextAuction(original,10);
assert.equal(newData.settings.season,10);
assert.deepEqual(newData.teams,[]);
assert.deepEqual(newData.transactions,[]);
assert.deepEqual(newData.players,original.players.map(({id,name,role})=>({id,name,role,status:"Available"})));
assert.equal(JSON.stringify(original),before);
assert.throws(()=>prepareNextAuction({...original,players:[original.players[0],original.players[0]]},10));
assert.throws(()=>prepareNextAuction(original,9));
console.log("Season lifecycle, copied identities, empty teams, and source immutability assertions passed");
