import { SeasonProvider } from "./context/SeasonContext";
import { AuthProvider } from "./context/AuthContext";
import { AuctionProvider } from "./context/AuctionContext";
import { TournamentProvider } from "./context/TournamentContext";
import { MatchProvider } from "./context/MatchContext";
import {
    MatchSetupProvider
} from "./context/MatchSetupContext";
import App from "./App";

export default function ApplicationShell() {
    return (
                <SeasonProvider>
                <AuthProvider>

                    <AuctionProvider>

                        <TournamentProvider>

                           <MatchProvider>
    <MatchSetupProvider>
        <App />
    </MatchSetupProvider>
</MatchProvider>

                        </TournamentProvider>

                    </AuctionProvider>

                </AuthProvider>
                </SeasonProvider>
    );
}
