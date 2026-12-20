
import { useState } from "react";

import {
    Users,
    Flag,
    MapPin,
    Trash2,
    ChevronRight
} from "lucide-react";

import CricketGround from "./CricketGround";

import {
    WICKET_TYPES,
    validateDismissal
} from "../../utils/scoringRules";

function PlayerChoices({
    players,
    value,
    onChange,
    optional = false
}) {
    return (
        <div className="hc-player-options">

            {optional && (
                <button
                    className={!value ? "active" : ""}
                    onClick={() => onChange(null)}
                >
                    None
                </button>
            )}

            {players.map(player => {

                const id = player.playerId ?? player.id;

                return (
                    <button
                        key={id}
                        className={
                            value === id ? "active" : ""
                        }
                        onClick={() => onChange(id)}
                    >
                        {player.name}
                    </button>
                );
            })}

        </div>
    );
}

export default function AdvancedDeliveryFields({
    match,
    original,
    draft,
    setDraft,
    inningsNumber
}) {
    const [expanded, setExpanded] = useState(null);
    const [groundOpen, setGroundOpen] = useState(false);

    const firstBattingTeamId =
        match.toss.battingFirstTeamId;

    const teams = [
        match.playingXI.teamA,
        match.playingXI.teamB
    ];

    const battingTeam = teams.find(team =>
        inningsNumber === 1
            ? team.teamId === firstBattingTeamId
            : team.teamId !== firstBattingTeamId
    );

    const bowlingTeam = teams.find(
        team => team.teamId !== battingTeam.teamId
    );

    const battingPlayers = battingTeam.players;
    const bowlingPlayers = bowlingTeam.players;

    const participants =
        draft.participants ??
        original.participants ??
        {};

    const wicket = draft.wicket ?? null;

    const specialDelivery = [
        "dead-ball",
        "before-delivery"
    ].includes(draft.deliveryType);

    function getName(id) {
        return [
            ...battingPlayers,
            ...bowlingPlayers
        ].find(player =>
            (player.playerId ?? player.id) === id
        )?.name ?? "Not selected";
    }

    function toggle(section) {
        setExpanded(old =>
            old === section ? null : section
        );
    }

    function updateParticipant(field, value) {
        setDraft(old => ({
            ...old,

            participants: {
                ...participants,
                [field]: value
            }
        }));
    }

    function updateWicket(changes) {
        setDraft(old => ({
            ...old,

            wicket: {
                ...old.wicket,
                ...changes
            }
        }));
    }

    function allowedDismissal(type) {
        try {
            validateDismissal({
                wicketType: type,
                deliveryType: draft.deliveryType,
                freeHit: false
            });

            return true;

        } catch {
            return false;
        }
    }

    function chooseDismissal(type) {

        const playerId =
            draft.deliveryType === "before-delivery"
                ? participants.nonStrikerId
                : participants.strikerId;

        const next = {
            type,
            playerId
        };

        if (type === "caught") {
            next.fielderId = null;
        }

        if (type === "run-out") {
            Object.assign(next, {
                firstFielderId: null,
                secondFielderId: null,
                survivingBatterEnd:
                    draft.deliveryType === "before-delivery"
                        ? "striker"
                        : null,
                directHit: false
            });
        }

        if (type === "obstructing-field") {
            next.survivingBatterEnd = null;
        }

        setDraft(old => ({
            ...old,
            wicket: next
        }));
    }

    const activeBatters = battingPlayers.filter(
        player => [
            participants.strikerId,
            participants.nonStrikerId
        ].includes(player.playerId ?? player.id)
    );

    const survivorId =
        wicket?.playerId === participants.strikerId
            ? participants.nonStrikerId
            : participants.strikerId;

    if (groundOpen) {
        return (
            <div className="hc-ground-overlay">

                <CricketGround
                    delivery={draft}
                    onSelect={shot => {
                        setDraft(old => ({
                            ...old,
                            shot
                        }));

                        setGroundOpen(false);
                    }}
                    onSkip={() => setGroundOpen(false)}
                    onBack={() => setGroundOpen(false)}
                />

            </div>
        );
    }

    return (
        <>

            {/* PARTICIPANTS */}

            <div className="hc-section">

                <button
                    className="hc-expand"
                    onClick={() => toggle("participants")}
                >
                    <Users size={20} />

                    <div>
                        <strong>Delivery participants</strong>

                        <small>
                            {getName(participants.bowlerId)}
                            {" to "}
                            {getName(participants.strikerId)}
                        </small>
                    </div>

                    <ChevronRight size={18} />
                </button>

                {expanded === "participants" && (
                    <>

                        <h3>Striker</h3>

                        <PlayerChoices
                            players={battingPlayers.filter(
                                player =>
                                    (player.playerId ?? player.id) !==
                                    participants.nonStrikerId
                            )}
                            value={participants.strikerId}
                            onChange={id =>
                                updateParticipant("strikerId", id)
                            }
                        />

                        <h3>Non-striker</h3>

                        <PlayerChoices
                            players={battingPlayers.filter(
                                player =>
                                    (player.playerId ?? player.id) !==
                                    participants.strikerId
                            )}
                            value={participants.nonStrikerId}
                            onChange={id =>
                                updateParticipant("nonStrikerId", id)
                            }
                        />

                        <button
                            className="v3-secondary"
                            onClick={() =>
                                setDraft(old => ({
                                    ...old,

                                    participants: {
                                        ...participants,
                                        strikerId:
                                            participants.nonStrikerId,
                                        nonStrikerId:
                                            participants.strikerId
                                    }
                                }))
                            }
                        >
                            Swap striker and non-striker
                        </button>

                        <h3>Bowler</h3>

                        <PlayerChoices
                            players={bowlingPlayers}
                            value={participants.bowlerId}
                            onChange={id =>
                                updateParticipant("bowlerId", id)
                            }
                        />

                        <p className="hc-help">
                            Participant changes must agree
                            with the historical player
                            selections. Any conflict must
                            be resolved before applying.
                        </p>

                    </>
                )}

            </div>

            {/* DISMISSAL */}

            <div className="hc-section">

                <button
                    className="hc-expand"
                    onClick={() => toggle("wicket")}
                >
                    <Flag size={20} />

                    <div>
                        <strong>Dismissal and fielders</strong>

                        <small>
                            {wicket
                                ? `${wicket.type} · ${getName(wicket.playerId)}`
                                : "No wicket"}
                        </small>
                    </div>

                    <ChevronRight size={18} />
                </button>

                {expanded === "wicket" && (
                    <>

                        <button
                            className="v3-secondary"
                            onClick={() =>
                                setDraft(old => ({
                                    ...old,
                                    wicket: null
                                }))
                            }
                        >
                            <Trash2 size={16} />
                            Remove dismissal
                        </button>

                        <h3>Dismissal type</h3>

                        <div className="hc-options">

                            {WICKET_TYPES.map(item => (
                                <button
                                    key={item.value}
                                    disabled={
                                        !allowedDismissal(item.value)
                                    }
                                    className={
                                        wicket?.type === item.value
                                            ? "active"
                                            : ""
                                    }
                                    onClick={() =>
                                        chooseDismissal(item.value)
                                    }
                                >
                                    {item.label}
                                </button>
                            ))}

                        </div>

                        {wicket && (
                            <>

                                <h3>Dismissed batter</h3>

                                <PlayerChoices
                                    players={activeBatters.filter(
                                        player => {

                                            const id =
                                                player.playerId ??
                                                player.id;

                                            if (
                                                draft.deliveryType ===
                                                "before-delivery"
                                            ) {
                                                return id ===
                                                    participants.nonStrikerId;
                                            }

                                            if ([
                                                "run-out",
                                                "obstructing-field"
                                            ].includes(wicket.type)) {
                                                return true;
                                            }

                                            return id ===
                                                participants.strikerId;
                                        }
                                    )}
                                    value={wicket.playerId}
                                    onChange={id =>
                                        updateWicket({
                                            playerId: id
                                        })
                                    }
                                />

                                {wicket.type === "caught" && (
                                    <>

                                        <h3>Catching fielder</h3>

                                        <PlayerChoices
                                            players={bowlingPlayers}
                                            value={wicket.fielderId}
                                            onChange={id =>
                                                updateWicket({
                                                    fielderId: id
                                                })
                                            }
                                        />

                                    </>
                                )}

                                {[
                                    "caught-behind",
                                    "stumped"
                                ].includes(wicket.type) && (
                                    <div className="hc-original">
                                        <small>WICKETKEEPER</small>
                                        <strong>
                                            {getName(
                                                bowlingTeam.wicketkeeperId
                                            )}
                                        </strong>
                                        <span>
                                            Credit follows the
                                            recorded wicketkeeper.
                                        </span>
                                    </div>
                                )}

                                {wicket.type === "caught-and-bowled" && (
                                    <div className="hc-original">
                                        <small>FIELDER</small>
                                        <strong>
                                            {getName(participants.bowlerId)}
                                        </strong>
                                    </div>
                                )}

                                {wicket.type === "run-out" && (
                                    <>

                                        <h3>First fielder</h3>

                                        <PlayerChoices
                                            players={bowlingPlayers}
                                            value={wicket.firstFielderId}
                                            optional
                                            onChange={id =>
                                                updateWicket({
                                                    firstFielderId: id,

                                                    secondFielderId:
                                                        !id ||
                                                        id === wicket.secondFielderId
                                                            ? null
                                                            : wicket.secondFielderId,

                                                    directHit: false
                                                })
                                            }
                                        />

                                        {wicket.firstFielderId && (
                                            <>

                                                <h3>
                                                    Second fielder
                                                    (optional)
                                                </h3>

                                                <PlayerChoices
                                                    players={
                                                        bowlingPlayers.filter(
                                                            player =>
                                                                (player.playerId ?? player.id) !==
                                                                wicket.firstFielderId
                                                        )
                                                    }
                                                    value={
                                                        wicket.secondFielderId
                                                    }
                                                    optional
                                                    onChange={id =>
                                                        updateWicket({
                                                            secondFielderId: id,
                                                            directHit: false
                                                        })
                                                    }
                                                />

                                            </>
                                        )}

                                    </>
                                )}

                                {[
                                    "run-out",
                                    "obstructing-field"
                                ].includes(wicket.type) && (
                                    <>

                                        <h3>
                                            Surviving batter's end
                                        </h3>

                                        <p className="hc-help">
                                            {getName(survivorId)}
                                            {" — before over-end rotation"}
                                        </p>

                                        <div className="hc-options">

                                            {[
                                                ["striker", "Striker end"],
                                                ["non-striker", "Non-striker end"]
                                            ].map(([value, label]) => (
                                                <button
                                                    key={value}
                                                    disabled={
                                                        draft.deliveryType ===
                                                            "before-delivery" &&
                                                        value !== "striker"
                                                    }
                                                    className={
                                                        wicket.survivingBatterEnd ===
                                                        value
                                                            ? "active"
                                                            : ""
                                                    }
                                                    onClick={() =>
                                                        updateWicket({
                                                            survivingBatterEnd:
                                                                value
                                                        })
                                                    }
                                                >
                                                    {label}
                                                </button>
                                            ))}

                                        </div>

                                    </>
                                )}

                            </>
                        )}

                        <p className="hc-help">
                            Historical free-hit status and
                            dismissal eligibility will be
                            verified during replay.
                        </p>

                    </>
                )}

            </div>

            {/* GROUND PLACEMENT */}

            <div className="hc-section">

                <button
                    className="hc-expand"
                    disabled={specialDelivery}
                    onClick={() => setGroundOpen(true)}
                >
                    <MapPin size={20} />

                    <div>
                        <strong>Ground placement</strong>

                        <small>
                            {draft.shot
                                ? `${draft.shot.region} · ${draft.shot.battingHand}-handed`
                                : "No placement recorded"}
                        </small>
                    </div>

                    <ChevronRight size={18} />
                </button>

                {draft.shot && (
                    <button
                        className="v3-secondary"
                        onClick={() =>
                            setDraft(old => ({
                                ...old,
                                shot: null
                            }))
                        }
                    >
                        <Trash2 size={16} />
                        Clear ground placement
                    </button>
                )}

            </div>

        </>
    );
}
