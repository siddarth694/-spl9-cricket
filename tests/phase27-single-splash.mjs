import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync('index.html','utf8');
const script=html.match(/<script>\s*\(\(\) => \{[\s\S]*?<\/script>/)[0].replace(/^<script>|<\/script>$/g,'');
for(const mode of ['android','github','production']) {
 const splash={hidden:true}, root={inert:false}, fallback={style:{}};
 const events=[];
 runInNewContext(script.replaceAll('%MODE%',mode).replaceAll('%BASE_URL%','/'),{document:{documentElement:{style:{}},getElementById:id=>id==='spl-launch'?splash:root,querySelector:()=>fallback},location:{pathname:'/',hash:'#/'},window:{addEventListener:(...args)=>events.push(args)},setTimeout:()=>1});
 assert.equal(splash.hidden,mode==='android');
 assert.equal(root.inert,mode!=='android');
 assert.equal(events.length,mode==='android'?0:4);
 if(mode==='android') assert.equal(fallback.textContent,'');
}
const styles=readFileSync('android/app/src/main/res/values/styles.xml','utf8');
assert(styles.includes('@drawable/spl_launch_blank'));
assert(!styles.includes('@drawable/spl_splash_icon'));
assert(readFileSync('android/app/src/main/res/drawable/spl_launch_blank.xml','utf8').includes('#062d23'));
console.log('PASS: Android skips legacy web splash; website retains it; native launch uses matching solid background');
