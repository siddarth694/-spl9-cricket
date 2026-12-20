
import { useState } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";

const CENTER = 180;
const RADIUS = 157;

const REGIONS = [
    { name: "Straight", angle: 0, distance: 137 },
    { name: "Long Off", angle: 30, distance: 137 },
    { name: "Mid Off", angle: 30, distance: 65 },
    { name: "Extra Cover", angle: 58, distance: 65 },
    { name: "Cover", angle: 62, distance: 137 },
    { name: "Point", angle: 90, distance: 137 },
    { name: "Backward Point", angle: 120, distance: 137 },
    { name: "Third Man", angle: 150, distance: 137 },
    { name: "Fine Leg", angle: 210, distance: 137 },
    { name: "Backward Square Leg", angle: 240, distance: 137 },
    { name: "Square Leg", angle: 270, distance: 137 },
    { name: "Mid Wicket", angle: 300, distance: 137 },
    { name: "Mid On", angle: 330, distance: 65 },
    { name: "Long On", angle: 330, distance: 137 }
];

// ============================================
// SHOT REGION GEOMETRY
// ============================================

export function getShotRegion(x, y, battingHand = "right") {

    const adjustedX =
        battingHand === "left" ? -x : x;

    const angle =
        (
            Math.atan2(adjustedX, -y) *
            180 / Math.PI + 360
        ) % 360;

    const distance = Math.hypot(x, y);

    if (angle < 15 || angle >= 345) {
        return "Straight";
    }

    if (angle < 45) {
        return distance < 0.6
            ? "Mid Off"
            : "Long Off";
    }

    if (angle < 75) {
        return distance < 0.6
            ? "Extra Cover"
            : "Cover";
    }

    if (angle < 105) return "Point";

    if (angle < 135) return "Backward Point";

    if (angle < 180) return "Third Man";

    if (angle < 225) return "Fine Leg";

    if (angle < 255) return "Backward Square Leg";

    if (angle < 285) return "Square Leg";

    if (angle < 315) return "Mid Wicket";

    return distance < 0.6
        ? "Mid On"
        : "Long On";
}

// ============================================
// DELIVERY LABEL
// ============================================

function getDeliveryLabel(delivery) {

    if (delivery?.wicket) {
        return delivery.wicket.type
            .replaceAll("-", " ")
            .toUpperCase();
    }

    const runs = delivery?.runs ?? 0;

    switch (delivery?.deliveryType) {

        case "wide":
            return runs === 0
                ? "Wide"
                : `Wide + ${runs}`;

        case "no-ball":
            return runs === 0
                ? "No-ball"
                : `No-ball + ${runs}`;

        case "bye":
            return `${runs} Byes`;

        case "leg-bye":
            return `${runs} Leg byes`;

        default:

            if (runs === 0) return "Dot ball";

            if (delivery?.boundary === 4) {
                return "FOUR";
            }

            if (delivery?.boundary === 6) {
                return "SIX";
            }

            return `${runs} ${runs === 1 ? "run" : "runs"}`;
    }
}

// ============================================
// KEEPER GLOVE ICON
// ============================================

function KeeperGlove() {

    return (
        <svg
            viewBox="0 0 40 40"
            width="32"
            height="32"
            aria-hidden="true"
        >

            <path
                d="
                    M12 29
                    L6 18
                    Q4 13 9 13
                    L14 19

                    L12 7
                    Q15 3 18 7
                    L20 16

                    L20 5
                    Q24 1 26 6
                    L26 16

                    L29 8
                    Q34 5 34 11
                    L31 24

                    L28 30
                    Z
                "
                fill="#f5ead5"
                stroke="#82968b"
                strokeWidth="1.3"
                strokeLinejoin="round"
            />

            <path
                d="M15 21 Q21 17 28 21"
                fill="none"
                stroke="#a4ada1"
                strokeWidth="1.2"
            />

            <rect
                x="12"
                y="30"
                width="16"
                height="6"
                rx="2"
                fill="#9fb5ac"
            />

        </svg>
    );
}

// ============================================
// MAIN COMPONENT
// ============================================

export default function CricketGround({
    delivery,
    onSelect,
    onSkip,
    onBack,
    disabled = false
}) {

    const [battingHand, setBattingHand] =
        useState("right");

    const keeperAllowed =
        Boolean(delivery) &&
        [
            "normal",
            "wide",
            "no-ball",
            "bye",
            "leg-bye"
        ].includes(delivery?.deliveryType ?? "normal") &&
        !delivery?.boundary &&
        (
            !delivery?.wicket ||
            [
                "caught-behind",
                "stumped",
                "run-out"
            ].includes(delivery.wicket.type)
        );

    // ========================================
    // DIRECT GROUND SELECTION
    // ========================================

    function handleGroundClick(event) {

        if (disabled) return;

        const svg = event.currentTarget;

        const matrix = svg.getScreenCTM();

        if (!matrix) return;

        const point = svg.createSVGPoint();

        point.x = event.clientX;
        point.y = event.clientY;

        const svgPoint = point.matrixTransform(
            matrix.inverse()
        );

        const x =
            (svgPoint.x - CENTER) / RADIUS;

        const y =
            (svgPoint.y - CENTER) / RADIUS;

        const distance = Math.hypot(x, y);

        // Ignore clicks outside the rope.

        if (distance > 1) return;

        onSelect?.({
            x: Number(x.toFixed(4)),
            y: Number(y.toFixed(4)),
            region: getShotRegion(
                x,
                y,
                battingHand
            ),
            battingHand,
            collectedByKeeper: false
        });
    }

    // ========================================
    // WICKETKEEPER COLLECTION
    // ========================================

    function handleKeeperClick() {

        if (!keeperAllowed || disabled) return;

        onSelect?.({
            x: 0,
            y: 0.36,
            region: "Wicketkeeper",
            battingHand,
            collectedByKeeper: true
        });
    }

    // ========================================
    // REGION LABELS
    // ========================================

    function renderRegionLabel(region) {

        const radians =
            region.angle * Math.PI / 180;

        const direction =
            battingHand === "left" ? -1 : 1;

        const x =
            CENTER +
            direction *
            region.distance *
            Math.sin(radians);

        const y =
            CENTER -
            region.distance *
            Math.cos(radians);

        const words = region.name.split(" ");

        const lines =
            region.name.length > 12
                ? [
                    words.slice(0, -1).join(" "),
                    words.at(-1)
                ]
                : [region.name];

        return (
            <text
                key={region.name}
                x={x}
                y={y}
                fill="#ffffff"
                fontSize="9.5"
                fontWeight="550"
                textAnchor="middle"
                dominantBaseline="middle"
                pointerEvents="none"
            >

                {lines.map((line, index) => (

                    <tspan
                        key={index}
                        x={x}
                        dy={index === 0 ? 0 : 11}
                    >
                        {line}
                    </tspan>

                ))}

            </text>
        );
    }

    // ========================================
    // SCREEN
    // ========================================

    return (

        <section className="cg-screen">

            <style>{`

                .cg-screen {
                    flex: 1;
                    min-height: 0;
                    width: 100%;
                    max-width: 540px;
                    margin: 0 auto;
                    display: flex;
                    flex-direction: column;
                    gap: 10px;
                    overflow: hidden;
                    box-sizing: border-box;
                    color: var(--spl-text);
                }

                .cg-header {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    flex-shrink: 0;
                }

                .cg-heading {
                    flex: 1;
                    min-width: 0;
                }

                .cg-heading h2 {
                    font-size: 18px;
                    font-weight: 800;
                    margin: 0;
                }

                .cg-heading p {
                    font-size: 11px;
                    color: var(--spl-text-muted);
                    margin: 3px 0 0;
                }

                .cg-back,
                .cg-skip {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 4px;
                    min-height: 40px;
                    padding: 8px 10px;
                    border-radius: 10px;
                    border: 1px solid var(--spl-border);
                    background: var(--spl-surface);
                    color: var(--spl-text);
                    font-size: 12px;
                    font-weight: 650;
                }

                .cg-delivery {
                    padding: 9px;
                    border-radius: 10px;
                    border: 1px solid var(--spl-border);
                    background: var(--spl-surface);
                    text-align: center;
                    font-size: 18px;
                    font-weight: 800;
                    flex-shrink: 0;
                    color: var(--spl-primary);
                }

                .cg-delivery[data-wicket="true"] {
                    color: var(--spl-danger);
                }

                .cg-hands {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 6px;
                    padding: 4px;
                    background: var(--spl-surface);
                    border: 1px solid var(--spl-border);
                    border-radius: 12px;
                    flex-shrink: 0;
                }

                .cg-hand {
                    min-height: 36px;
                    padding: 7px;
                    border-radius: 8px;
                    background: transparent;
                    border: 1px solid transparent;
                    color: var(--spl-text-muted);
                    font-size: 12px;
                    font-weight: 650;
                }

                .cg-hand.active {
                    background: var(--spl-primary-soft);
                    color: var(--spl-primary);
                    border-color: var(--spl-primary);
                }

                .cg-ground-container {
                    flex: 1;
                    min-height: 0;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    overflow: hidden;
                }

                .cg-ground {
                    display: block;
                    width: 100%;
                    height: 100%;
                    max-width: 470px;
                    max-height: 100%;
                    min-height: 0;
                    cursor: crosshair;
                    touch-action: manipulation;
                    user-select: none;
                    -webkit-tap-highlight-color: transparent;
                }

                .cg-footer {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 12px;
                    flex-shrink: 0;
                    padding: 0 4px 4px;
                }

                .cg-help {
                    flex: 1;
                    font-size: 11px;
                    line-height: 1.5;
                    color: var(--spl-text-muted);
                }

                .cg-keeper {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    gap: 3px;
                    min-width: 76px;
                    min-height: 65px;
                    padding: 6px 12px;
                    background: var(--spl-surface);
                    border: 1px solid var(--spl-border);
                    border-radius: 12px;
                    color: var(--spl-text);
                    font-size: 11px;
                    font-weight: 700;
                    flex-shrink: 0;
                }

                .cg-keeper:not(:disabled):hover {
                    border-color: var(--spl-primary);
                    background: var(--spl-primary-soft);
                }

                .cg-keeper:disabled {
                    opacity: 0.35;
                    cursor: not-allowed;
                }

                .cg-screen button:focus-visible {
                    outline: 2px solid var(--spl-primary);
                    outline-offset: 2px;
                }

                @media (max-height: 720px) {

                    .cg-screen {
                        gap: 6px;
                    }

                    .cg-delivery {
                        padding: 6px;
                        font-size: 16px;
                    }

                    .cg-keeper {
                        min-height: 54px;
                        padding: 4px 10px;
                    }

                    .cg-keeper svg {
                        width: 25px;
                        height: 25px;
                    }
                }

            `}</style>

            {/* HEADER */}

            <div className="cg-header">

                <button
                    type="button"
                    className="cg-back"
                    onClick={onBack}
                    disabled={disabled}
                    aria-label="Go back"
                >
                    <ArrowLeft size={20} />
                </button>

                <div className="cg-heading">

                    <h2>Shot placement</h2>

                    <p>Tap the shot location</p>

                </div>

                <button
                    type="button"
                    className="cg-skip"
                    disabled={disabled}
                    onClick={onSkip}
                >
                    Skip
                    <ChevronRight size={16} />
                </button>

            </div>

            {/* DELIVERY SUMMARY */}

            <div
                className="cg-delivery"
                data-wicket={Boolean(delivery?.wicket)}
            >
                {getDeliveryLabel(delivery)}
            </div>

            {/* BATTING HAND */}

            <div className="cg-hands">

                {[
                    ["right", "Right hand"],
                    ["left", "Left hand"]
                ].map(([value, label]) => (

                    <button
                        type="button"
                        key={value}
                        disabled={disabled}
                        aria-pressed={battingHand === value}
                        className={
                            "cg-hand " +
                            (battingHand === value
                                ? "active"
                                : "")
                        }
                        onClick={() => setBattingHand(value)}
                    >
                        {label}
                    </button>

                ))}

            </div>

            {/* SIMPLE CLASSIC CRICKET GROUND */}

            <div className="cg-ground-container">

                <svg
                    viewBox="0 0 360 360"
                    className="cg-ground"
                    onClick={handleGroundClick}
                    aria-label="Select cricket shot location"
                    preserveAspectRatio="xMidYMid meet"
                    style={{
                        cursor: disabled
                            ? "not-allowed"
                            : "crosshair"
                    }}
                >

                    {/* Outer grass */}

                    <circle
                        cx={CENTER}
                        cy={CENTER}
                        r="165"
                        fill="#285b35"
                    />

                    {/* Plain green playing area */}

                    <circle
                        cx={CENTER}
                        cy={CENTER}
                        r={RADIUS}
                        fill="#43834a"
                    />

                    {/* Inner fielding circle */}

                    <circle
                        cx={CENTER}
                        cy={CENTER}
                        r="86"
                        fill="none"
                        stroke="#e3eddb"
                        strokeWidth="1.2"
                        strokeDasharray="4 5"
                        opacity=".9"
                    />

                    {/* Simple pitch */}

                    <rect
                        x="167"
                        y="137"
                        width="26"
                        height="86"
                        rx="1"
                        fill="#cbb58a"
                    />

                    {/* Bowling creases */}

                    <path
                        d="
                            M161 145 H199
                            M161 215 H199
                        "
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                    />

                    {/* Popping creases */}

                    <path
                        d="
                            M158 155 H202
                            M158 205 H202
                        "
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="1.4"
                    />

                    {/* Return creases */}

                    <path
                        d="
                            M167 145 V155
                            M193 145 V155
                            M167 205 V215
                            M193 205 V215
                        "
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="1.2"
                    />

                    {/* Bowler-end stumps */}

                    <path
                        d="
                            M175 138 V145
                            M180 138 V145
                            M185 138 V145
                            M174 138 H186
                        "
                        fill="none"
                        stroke="#fff5db"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                    />

                    {/* Striker-end stumps */}

                    <path
                        d="
                            M175 215 V222
                            M180 215 V222
                            M185 215 V222
                            M174 222 H186
                        "
                        fill="none"
                        stroke="#fff5db"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                    />

                    {/* Boundary rope */}

                    <circle
                        cx={CENTER}
                        cy={CENTER}
                        r={RADIUS}
                        fill="none"
                        stroke="#f5f5e9"
                        strokeWidth="1.8"
                    />

                    {/* Fielding position names */}

                    {REGIONS.map(renderRegionLabel)}

                </svg>

            </div>

            {/* KEEPER OUTSIDE THE GROUND */}

            <div className="cg-footer">

                <div className="cg-help">

                    Tap anywhere inside the boundary
                    to record the shot location.

                    {keeperAllowed && (
                        <div style={{ marginTop: "3px" }}>
                            Use Keeper if the wicketkeeper collected the ball.
                        </div>
                    )}

                </div>

                <button
                    type="button"
                    className="cg-keeper"
                    disabled={!keeperAllowed || disabled}
                    onClick={handleKeeperClick}
                    aria-label="Record ball collected by wicketkeeper"
                    title={
                        keeperAllowed
                            ? "Collected by wicketkeeper"
                            : "Unavailable for this delivery"
                    }
                >

                    <KeeperGlove />

                    <span>Keeper</span>

                </button>

            </div>

        </section>
    );
}
