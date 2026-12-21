// Conditional projections only; never write tournament data.
export function projectScenario(rows, fixtures, inputs, rules) {
 const result=rows.map(r=>({...r}));const byId=new Map(result.map(r=>[String(r.id),r]));
 for(const m of fixtures){const v=inputs[m.id];if(!v)throw Error('Enter every remaining fixture result');const a=byId.get(String(m.teamAId)),b=byId.get(String(m.teamBId));if(!a||!b||a===b)throw Error('Unknown teams');const p=m.rulesSnapshot?.pointsRules??rules;
 if(v.outcome==='nr'){a.points+=p.noResult;b.points+=p.noResult;continue;}
 const x=Number(v.a),y=Number(v.b),ab=Number(v.ab),bb=Number(v.bb),max=Number(v.max),bpo=Number(v.bpo);
 if([v.a,v.b,v.ab,v.bb,v.max,v.bpo].some(z=>z===''||z==null)||![x,y,ab,bb,max,bpo].every(Number.isSafeInteger)||x<0||y<0||ab<1||bb<1||max<1||bpo<1||ab>max||bb>max)throw Error('Enter valid runs and effective legal balls for every fixture');
 a.points+=x>y?p.win:x<y?p.loss:p.tie;b.points+=y>x?p.win:y<x?p.loss:p.tie;
 for(const [t,f,g,fb,gb] of [[a,x,y,ab,bb],[b,y,x,bb,ab]]){t.runsFor+=f;t.runsAgainst+=g;t.oversFor+=fb/bpo;t.oversAgainst+=gb/bpo;}
 }
 for(const t of result)t.nrr=t.oversFor&&t.oversAgainst?t.runsFor/t.oversFor-t.runsAgainst/t.oversAgainst:null;
 result.sort((a,b)=>b.points-a.points||(b.nrr??0)-(a.nrr??0));result.forEach((t,i)=>t.rank=i&&t.points===result[i-1].points&&Math.abs((t.nrr??0)-(result[i-1].nrr??0))<1e-10?result[i-1].rank:i+1);return result;
}
// Find the least winning margin / latest successful chase under fixed other results.
export function solveTarget(rows,fixtures,inputs,rules,{team,rank,fixtureId,mode,score}){
 const m=fixtures.find(f=>f.id===fixtureId);if(!m)throw Error('Choose a remaining fixture');const a=String(m.teamAId)===String(team);if(!a&&String(m.teamBId)!==String(team))throw Error('Choose a fixture involving your team');
 const base=inputs[m.id]??{},max=Number(base.max),bpo=Number(base.bpo),n=Number(score);if(!Number.isSafeInteger(max)||max<1||max>720||!Number.isSafeInteger(bpo)||bpo<1||!Number.isSafeInteger(n)||n<1||n>2000)throw Error('Enter allocated balls (1–720) and expected score (1–2000)');
 const qualifying=[];
 for(let k=mode==='chase'?max:1;mode==='chase'?k>=1:k<=n;k+=mode==='chase'?-1:1){const own=mode==='chase'?n+1:n,opp=mode==='chase'?n:n-k,ownBalls=mode==='chase'?k:max;const v={...base,outcome:'score',a:a?own:opp,b:a?opp:own,ab:a?ownBalls:max,bb:a?max:ownBalls};const projected=projectScenario(rows,fixtures,{...inputs,[m.id]:v},rules);const t=projected.find(r=>String(r.id)===String(team));if(t.rank===Number(rank)&&projected.filter(r=>r.rank===t.rank).length===1)qualifying.push({value:k,projected});}if(!qualifying.length)return null; const best=qualifying[0];return {...best,allWins:qualifying.length===(mode==='chase'?max:n),continuous:qualifying.length===(mode==='chase'?best.value:n-best.value+1)};
}

// Only actual upcoming official league fixtures, in schedule order.
export function upcomingNRRFixtures(fixtures, team, rows) {
 const ids=new Set(rows.map(r=>String(r.id))), id=String(team);
 return fixtures.filter(m=>m.stage==='league'&&m.status==='scheduled'&&String(m.teamAId)!==String(m.teamBId)&&ids.has(String(m.teamAId))&&ids.has(String(m.teamBId))&&[m.teamAId,m.teamBId].map(String).includes(id)).sort((a,b)=>String(a.scheduledAt??'').localeCompare(String(b.scheduledAt??''))||String(a.id).localeCompare(String(b.id)));
}
export function fixtureAllocation(m){
 const overs=Number(m?.rulesSnapshot?.matchRules?.overs), bpo=Number(m?.rulesSnapshot?.matchRules?.ballsPerOver??6);
 return Number.isSafeInteger(overs)&&overs>0&&Number.isSafeInteger(bpo)&&bpo>0&&overs*bpo<=720?{overs,bpo,max:overs*bpo}:null;
}
