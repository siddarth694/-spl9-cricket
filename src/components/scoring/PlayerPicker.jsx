import {
    ChevronRight,
    CheckCircle2
} from "lucide-react";

export default function PlayerPicker({
    title,
    subtitle,
    players = [],
    selectedId = null,
    onSelect,
    getDetails,
    onSkip,
    skipLabel = "Skip"
}) {
    return (
        <section className="sv-step">

            <header className="sv-step-heading">
                <h2>{title}</h2>

                {subtitle && (
                    <p>{subtitle}</p>
                )}
            </header>

            <div className="sv-player-list">

                {players.map(player => {
                    const id =
                        player.playerId ?? player.id;

                    const selected =
                        selectedId === id;

                    return (
                        <button
                            key={id}
                            className={
                                `sv-player-option ${
                                    selected ? "selected" : ""
                                }`
                            }
                            onClick={() => onSelect(id)}
                        >

                            <div className="sv-avatar">
                                {player.name?.[0] ?? "?"}
                            </div>

                            <div className="sv-player-name">

                                <strong>{player.name}</strong>

                                {getDetails && (
                                    <small>
                                        {getDetails(player)}
                                    </small>
                                )}

                            </div>

                            {selected
                                ? <CheckCircle2 size={21} />
                                : <ChevronRight size={20} />
                            }

                        </button>
                    );
                })}

                {!players.length && (
                    <p>No eligible players available.</p>
                )}

            </div>

            {onSkip && (
                <button
                    className="sv-secondary"
                    onClick={onSkip}
                >
                    {skipLabel}
                </button>
            )}

        </section>
    );
}