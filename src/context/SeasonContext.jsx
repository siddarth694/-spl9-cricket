import { createContext, useContext } from "react";
import { SEASON_CATALOG, SELECTED_SEASON, SEASON_ID } from "../utils/season.js";
const SeasonContext = createContext(null);
const value = Object.freeze({season: SELECTED_SEASON, seasonId: SEASON_ID, seasons: SEASON_CATALOG});
export function SeasonProvider({children}) {
    return <SeasonContext.Provider value={value}>{children}</SeasonContext.Provider>;
}
export function useSeason() {
    const context = useContext(SeasonContext);
    if (!context) throw new Error("SeasonProvider is missing");
    return context;
}
