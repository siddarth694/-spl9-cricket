import { doc } from "firebase/firestore";
import { getIdTokenResult } from "firebase/auth";
import { auth, db } from "../firebase";

export async function scoringIdentity() {
    const user = auth.currentUser;
    if (!user) throw new Error("Sign in to score.");
    const token = await getIdTokenResult(user);
    const sessionId = token.claims.splSessionId;
    if (typeof sessionId !== "string" || !sessionId) throw new Error("Invalid scoring session.");
    return { uid: user.uid, sessionId };
}

// Called only after all transaction reads, before scoring writes.
export function writeScoringLock(transaction, matchId, identity) {
    transaction.set(doc(db, "scoringLocks", matchId), identity);
}
