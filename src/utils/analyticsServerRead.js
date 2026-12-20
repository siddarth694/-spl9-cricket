import { getDocFromServer } from 'firebase/firestore';
import { auth } from '../firebase.js';
import { createInFlightReads } from './inFlightReads.js';
const databases = new WeakMap();
export function readAnalyticsDocument(ref) {
    // Only public scorecards are shared; other documents retain original semantics.
    if (!/^scorecards\/[^/]+$/.test(ref.path)) return getDocFromServer(ref);
    let read = databases.get(ref.firestore);
    if (!read) { read = createInFlightReads(getDocFromServer); databases.set(ref.firestore, read); }
    return read(JSON.stringify([auth.currentUser?.uid ?? null, ref.path]), ref);
}
