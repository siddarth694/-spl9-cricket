import { doc } from "firebase/firestore";
import { SEASON_ID } from "./utils/season.js";
import { db } from "./firebaseBase.js";
export * from "./firebaseBase.js";
export { default } from "./firebaseBase.js";
export const auctionRef = doc(db, "auction", SEASON_ID);
