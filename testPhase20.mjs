import assert from 'node:assert/strict';
import {makeReports,toCSV,csvCell} from './src/utils/reportData.js';
assert.equal(csvCell('=1+1'),'"\'=1+1"');assert.equal(csvCell('a"b'),'"a""b"');assert.equal(csvCell(-2),'"-2"');assert.equal(toCSV({headers:['A'],rows:[['B']]}),'"A"\r\n"B"');
const input={season:9,scope:'official',auction:{teams:[{id:1,name:'A',budget:3000}],players:[{id:'p',name:'P'}],transactions:[{playerId:'p',teamId:1,points:100}]},matches:[],records:[],rules:{enableNRR:false}};
const r=makeReports(input);assert.equal(r.reports.length,6);assert.equal(r.reports.find(x=>x.id==='auction').sections[0].rows[0][3],2900);assert.equal(r.reports.find(x=>x.id==='squads').sections[0].rows[0][3],'A');assert.equal(r.scope,'official');assert.equal(input.auction.teams[0].budget,3000);console.log('9/9 Phase 20 assertions passed');
