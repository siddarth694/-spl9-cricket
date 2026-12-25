import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateManifest,releaseRoot} from '../src/features/appUpdate/policy.js';
const [apk,name,code,min,...notes]=process.argv.slice(2);
if(!apk||!name||!code||!min||!notes.length)throw new Error('Usage: node scripts/make-update-manifest.mjs APK VERSION CODE MIN_CODE "Release note"');
const data=readFileSync(apk);const m=validateManifest({schema:1,versionName:name,versionCode:Number(code),minimumVersionCode:Number(min),url:releaseRoot+'spl-v'+name+'/SPL.apk',sha256:createHash('sha256').update(data).digest('hex'),bytes:data.length,notes});
writeFileSync('public/app-update.json',JSON.stringify(m,null,2)+'\n');console.log('Manifest created. Upload signed APK to matching GitHub release BEFORE deploying manifest.');
