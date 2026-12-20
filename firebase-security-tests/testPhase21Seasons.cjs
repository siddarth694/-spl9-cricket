const {initializeTestEnvironment, assertSucceeds, assertFails} = require("@firebase/rules-unit-testing");
const {doc, setDoc, getDoc, deleteDoc, updateDoc, writeBatch} = require("firebase/firestore");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const ADMIN = "p382LEeJy8SgxorPsSeiluGmrWr2";
const id = n => "season" + n;
const registry = (db,n) => doc(db,"seasons",id(n));
const control = db => doc(db,"seasonControl","current");
const a = (db,n) => doc(db,"auction",id(n));
const t = (db,n) => doc(db,"tournaments",id(n));
const auction = n => ({settings:{season:n},players:[{id:"p1",name:"Player",role:"Bowler",status:"Available"}],teams:[],transactions:[],version:1});
const tournament = n => ({settings:{id:id(n),season:n},version:1,schemaVersion:1});
function create(db, active, next, register9=false) {
    const batch = writeBatch(db);
    if(register9) batch.set(registry(db,9),{number:9,status:"active"});
    batch.set(control(db),{active,pending:next});
    batch.set(registry(db,next),{number:next,status:"draft"});
    return batch.commit();
}
function initialize(db,n, data=auction(n)) {
    const batch=writeBatch(db);
    batch.set(a(db,n),data);
    batch.set(t(db,n),tournament(n));
    batch.update(registry(db,n),{status:"upcoming"});
    return batch.commit();
}
function activate(db,old,next) {
    const batch=writeBatch(db);
    batch.update(registry(db,old),{status:"archived"});
    batch.update(registry(db,next),{status:"active"});
    batch.set(control(db),{active:next,pending:0});
    return batch.commit();
}
(async()=>{
    // Hard-coded demo ID, and local emulator only. Never run against production.
    const env = await initializeTestEnvironment({projectId:"demo-spl-security21",firestore:{
        host:"127.0.0.1",port:8180,rules:fs.readFileSync("firestore.rules","utf8")
    }});
    let count=0;
    const pass=async (label,operation)=>{await assertSucceeds(operation);count++;console.log("PASS "+label);};
    const deny=async (label,operation)=>{await assertFails(operation);count++;console.log("PASS "+label);};
    try {
        await env.clearFirestore();
        const admin=env.authenticatedContext(ADMIN).firestore();
        const guest=env.unauthenticatedContext().firestore();
        const other=env.authenticatedContext("not-admin").firestore();
        const original={...auction(9),teams:[{id:1,name:"Existing",budget:3000}],players:[{id:"p1",name:"Player",role:"Bowler",status:"Sold"}],
            transactions:[{id:"txn1",playerId:"p1",teamId:1,points:50}]};
        await pass("legacy SPL 9 writable with no registry",setDoc(a(admin,9),original));
        await pass("legacy tournament creation",setDoc(t(admin,9),tournament(9)));
        await pass("guest can read existing auction",getDoc(a(guest,9)));
        await deny("guest cannot edit legacy auction",setDoc(a(guest,9),original));
        await deny("unregistered season auction denied",setDoc(a(admin,10),auction(10)));
        await deny("unregistered tournament denied",setDoc(t(admin,10),tournament(10)));
        await deny("arbitrary active season registry denied",setDoc(registry(admin,10),{number:10,status:"active"}));
        await deny("guest cannot atomically create season",create(guest,9,10,true));
        await deny("other authenticated user cannot create",create(other,9,10,true));
        await deny("standalone legacy registry denied",setDoc(registry(admin,9),{number:9,status:"active"}));
        await pass("admin creates draft atomically and registers legacy",create(admin,9,10,true));
        assert.deepEqual((await getDoc(a(admin,9))).data(),original);
        assert.equal((await getDoc(registry(admin,9))).data().status,"active");
        assert.equal((await getDoc(registry(admin,10))).data().status,"draft");
        assert.equal((await getDoc(a(admin,10))).exists(),false);
        await deny("cannot create a second pending season",create(admin,10,11));
        await deny("cannot create existing draft again",create(admin,9,10));
        await deny("draft auction create outside initialization denied",setDoc(a(admin,10),auction(10)));
        await deny("draft cannot be promoted without documents",updateDoc(registry(admin,10),{status:"upcoming"}));
        await deny("draft cannot be activated",activate(admin,9,10));
        await deny("old season cannot archive independently",updateDoc(registry(admin,9),{status:"archived"}));
        await deny("registry delete denied",deleteDoc(registry(admin,10)));
        await deny("control delete denied",deleteDoc(control(admin)));
        await deny("non-admin cannot initialize",initialize(other,10));
        await deny("initialization with copied teams rejected",initialize(admin,10,{...auction(10),teams:original.teams}));
        await deny("initialization with old transactions rejected",initialize(admin,10,{...auction(10),transactions:original.transactions}));
        await pass("draft initialized atomically",initialize(admin,10));
        assert.deepEqual((await getDoc(a(admin,9))).data(),original);
        assert.equal((await getDoc(registry(admin,9))).data().status,"active");
        assert.equal((await getDoc(registry(admin,10))).data().status,"upcoming");
        assert.deepEqual((await getDoc(a(admin,10))).data(),auction(10));
        await pass("guest can browse initialized upcoming data",getDoc(a(guest,10)));
        await deny("upcoming auction read-only",updateDoc(a(admin,10),{version:2}));
        await deny("upcoming tournament read-only",updateDoc(t(admin,10),{version:2}));
        await deny("cannot initialize twice",initialize(admin,10));
        await deny("cannot activate outside atomic transition",updateDoc(registry(admin,10),{status:"active"}));
        await deny("non-admin cannot activate",activate(other,9,10));
        await deny("control alone cannot activate",setDoc(control(admin),{active:10,pending:0}));
        await pass("prior active remains writable before activation",updateDoc(a(admin,9),{version:2}));
        const latest9={...original,version:2};
        await pass("admin activates initialized season in one batch",activate(admin,9,10));
        assert.deepEqual((await getDoc(a(admin,9))).data(),latest9);
        assert.equal((await getDoc(registry(admin,9))).data().status,"archived");
        assert.equal((await getDoc(registry(admin,10))).data().status,"active");
        await deny("archived season auction is read-only",updateDoc(a(admin,9),{version:3}));
        await deny("archived season tournament is read-only",updateDoc(t(admin,9),{version:2}));
        await deny("archived season cannot reactivate",updateDoc(registry(admin,9),{status:"active"}));
        await pass("new active auction can add teams",updateDoc(a(admin,10),{version:2,teams:[{id:1,name:"New",budget:3000}]}));
        await pass("new active tournament can update",updateDoc(t(admin,10),{version:2}));
        await deny("cannot overwrite new season with prior season",setDoc(a(admin,10),auction(9)));
        await deny("no active auction deletion",deleteDoc(a(admin,10)));
        await deny("guest cannot edit a new active season",updateDoc(a(guest,10),{version:3}));
        await pass("guest can still read archived SPL 9",getDoc(a(guest,9)));
        await deny("cannot skip season numbers",create(admin,10,12));
        await pass("next season can be created after activation",create(admin,10,11));
        await pass("SPL 11 can initialize",initialize(admin,11));
        await pass("SPL 11 can activate",activate(admin,10,11));
        await deny("SPL 10 is now archived",updateDoc(a(admin,10),{version:3}));
        assert.deepEqual((await getDoc(a(admin,9))).data(),latest9);
        // Compatibility when an existing season9 registry was already provisioned.
        await env.clearFirestore();
        await env.withSecurityRulesDisabled(async ctx=>{
            const fixture=ctx.firestore();
            await setDoc(registry(fixture,9),{number:9,status:"active"});
            await setDoc(a(fixture,9),original);
        });
        await pass("pre-registered SPL 9 remains writable",updateDoc(a(admin,9),{version:2}));
        await pass("create draft with existing SPL 9 registry",create(admin,9,10));
        console.log(count+" season security assertions passed (plus data equality checks)");
    } finally {await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
