// Seed ONLY local demo emulators. Does not use a service account or real Firebase API.
const {initializeTestEnvironment}=require("@firebase/rules-unit-testing");
const {doc,getDoc,setDoc}=require("firebase/firestore");
const fs=require("node:fs");
const projectId="demo-spl-cricket";
const uid="p382LEeJy8SgxorPsSeiluGmrWr2";
(async()=>{
    const url="http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-spl-cricket/accounts";
    const res=await fetch(url,{method:"POST",headers:{"Authorization":"Bearer owner","Content-Type":"application/json"},
        body:JSON.stringify({localId:uid,email:"admin@spl-demo.test",password:"DemoOnly123!",emailVerified:true})});
    const response=await res.json();
    if(!res.ok && !["EMAIL_EXISTS","DUPLICATE_LOCAL_ID"].includes(response.error?.message)) {
        throw new Error("Creating local demo admin failed: "+JSON.stringify(response));
    }
    if(res.ok && response.localId!==uid) throw new Error("Unexpected local admin UID");
    const {createDefaultTournament}=await import("../src/utils/tournamentRules.js");
    const env=await initializeTestEnvironment({projectId,firestore:{
        host:"127.0.0.1",port:8080,rules:fs.readFileSync("firestore.rules","utf8")
    }});
    try {
        await env.withSecurityRulesDisabled(async ctx=>{
            const db=ctx.firestore();
            const a=doc(db,"auction","season9"), t=doc(db,"tournaments","season9");
            if(!(await getDoc(a)).exists()) await setDoc(a,{
                settings:{season:9,minSquadSize:15,maxSquadSize:22,basePrices:{"Batsman":1,"Bowler":1,"All Rounder":1,"Next Gen":1}},
                teams:Array.from({length:4},(_,i)=>({id:i+1,name:"Demo Team "+(i+1),budget:3000,color:["#2563eb","#dc2626","#16a34a","#d97706"][i]})),
                players:[{id:"demo1",name:"Demo Bowler",role:"Bowler",status:"Sold"},{id:"demo2",name:"Demo Batter",role:"Batsman",status:"Available"},{id:"demo3",name:"Demo All Rounder",role:"All Rounder",status:"Retained"}],
                transactions:[{id:"demoTxn1",playerId:"demo1",teamId:1,points:100,type:"Sold",date:"2026-01-01T09:00:00.000Z"},{id:"demoTxn2",playerId:"demo3",teamId:2,points:0,type:"Retained",date:"2026-01-01T09:00:00.000Z"}],
                version:1
            });
            if(!(await getDoc(t)).exists()) await setDoc(t,{settings:createDefaultTournament(9),version:1,schemaVersion:1});
        });
        console.log("Local demo ready. Sign in with admin@spl-demo.test / DemoOnly123!");
        console.log("No cloud Firebase project was contacted.");
    } finally {await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
