import {signInWithEmailAndPassword} from 'firebase/auth';
import {auth,db,USING_EMULATORS} from './firebaseBase.js';
export async function signInForBrowserTest(email,password){
 if(import.meta.env.MODE!=='phase225-test'||!import.meta.env.DEV||!USING_EMULATORS||db.app.options.projectId!=='demo-spl-browser225')throw Error('Isolated test only');
 return signInWithEmailAndPassword(auth,email,password);
}
