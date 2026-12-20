// Integration test against the disposable demo Auth + Firestore emulators only.
// Run seedDemo.cjs on a fresh demo emulator before executing this file.
import assert from "node:assert/strict";
import {initializeApp, deleteApp} from "firebase/app";
import {getAuth, connectAuthEmulator, signInWithEmailAndPassword, signOut} from "firebase/auth";
import {getFirestore, connectFirestoreEmulator, doc, getDocFromServer, updateDoc, terminate, setDoc, serverTimestamp} from "firebase/firestore";
import {createNextSeason, initializeSeason, activateSeason} from "./src/utils/seasonLifecycle.js";
const app=initializeApp({apiKey:"demo-spl-cricket",projectId:"demo-spl-cricket",authDomain:"localhost",appId:"1:123456789:web:demo"});
const auth=getAuth(app);
connectAuthEmulator(auth,"http://127.0.0.1:9099",{disableWarnings:true});
const db=getFirestore(app);
connectFirestoreEmulator(db,"127.0.0.1",8080);
const read=async(collection,id)=>(await getDocFromServer(doc(db,collection,id))).data();
try{
    const {user}=await signInWithEmailAndPassword(auth,"admin@spl-demo.test","DemoOnly123!");
    assert.equal(user.uid,"p382LEeJy8SgxorPsSeiluGmrWr2");
    const previous=await read("auction","season9");
    const previousTournament=await read("tournaments","season9");
    assert.ok(previous.players.length>0 && previous.transactions.length>0);
    const attempts=await Promise.allSettled([createNextSeason(db,9,10),createNextSeason(db,9,10)]);
    assert.equal(attempts.filter(x=>x.status==="fulfilled").length,1);
    assert.equal((await read("seasons","season9")).status,"active");
    assert.equal((await read("seasons","season10")).status,"draft");
    assert.equal(await read("auction","season10"),undefined);
    await initializeSeason(db,9,10,user.uid);
    await assert.rejects(initializeSeason(db,9,10,user.uid));
    const next=await read("auction","season10");
    assert.deepEqual(next.teams,[]);
    assert.deepEqual(next.transactions,[]);
    assert.deepEqual(next.players,previous.players.map(({id,name,role})=>({id,name,role,status:"Available"})));
    assert.equal((await read("tournaments","season10")).settings.season,10);
    assert.equal((await read("seasons","season10")).status,"upcoming");
    assert.deepEqual(await read("auction","season9"),previous);
    assert.deepEqual(await read("tournaments","season9"),previousTournament);
    await assert.rejects(updateDoc(doc(db,"auction","season10"),{version:2}));
    const matchRef=doc(db,"matches","season9_demo");
    await setDoc(matchRef,{id:"season9_demo",tournamentId:"season9",season:9,schemaVersion:1,
        teamAId:1,teamBId:2,matchNumber:1,scheduledAt:"2026-01-01T09:00:00",venue:"Demo",stage:"league",
        history:[],updatedBy:user.uid,updatedAt:serverTimestamp(),status:"scheduled",rulesSnapshot:null,
        playingXI:null,toss:null,result:null,version:1,createdAt:serverTimestamp()});
    await assert.rejects(activateSeason(db,9,10),/Finish or cancel/);
    await updateDoc(matchRef,{status:"cancelled",version:2,history:[{action:"cancel"}],updatedAt:serverTimestamp(),updatedBy:user.uid});
    const previousMatch=await read("matches","season9_demo");
    await activateSeason(db,9,10);
    assert.equal((await read("seasons","season9")).status,"archived");
    assert.equal((await read("seasons","season10")).status,"active");
    await assert.rejects(updateDoc(doc(db,"auction","season9"),{version:2}));
    await updateDoc(doc(db,"auction","season10"),{version:2,teams:[{id:1,name:"New Team",budget:3000,color:"#2563eb"}]});
    assert.equal((await read("auction","season10")).teams.length,1);
    assert.deepEqual(await read("auction","season9"),previous);
    assert.deepEqual(await read("tournaments","season9"),previousTournament);
    assert.deepEqual(await read("matches","season9_demo"),previousMatch);
    await assert.rejects(updateDoc(matchRef,{status:"scheduled",version:3,history:[{action:"cancel"},{action:"reschedule"}],updatedAt:serverTimestamp(),updatedBy:user.uid}));
    console.log("Actual Firebase SDK service integration passed: concurrency, initialization, activation, isolation and archival.");
} finally {
    await signOut(auth);
    await terminate(db);
    await deleteApp(app);
}
