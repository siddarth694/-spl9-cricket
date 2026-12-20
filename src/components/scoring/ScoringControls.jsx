import {
    ArrowLeftRight,
    History,
    Undo2,
    MoreHorizontal
} from "lucide-react";

const quickRuns = [0, 1, 2, 3, 4, 6];

export default function ScoringControls({
    disabled = false,
    onDelivery,
    onExtras,
    onWicket,
    onOther,
    onStrikeChange,
    onUndo,
    onHistory
}) {
    function selectRuns(runs) {
        onDelivery({
            type: "delivery",

            deliveryType: "normal",

            runs,

            boundary:
                [4, 6].includes(runs)
                    ? runs
                    : null,

            completedRuns:
                [4, 6].includes(runs)
                    ? 0
                    : runs
        });
    }

    return (
        <div className="sc-panel">

            <div className="sc-section-heading">
                Record delivery
            </div>

            <div className="sc-run-grid">

                {quickRuns.map(runs => (

                    <button
                        key={runs}
                        disabled={disabled}
                        className={
                            `sc-run-button run-${runs}`
                        }
                        onClick={() => selectRuns(runs)}
                    >
                        {runs}
                    </button>

                ))}

                <button
                    className="sc-run-button wicket"
                    disabled={disabled}
                    onClick={onWicket}
                >
                    W
                </button>

                <button
                    className="sc-run-button other"
                    disabled={disabled}
                    onClick={onOther}
                >
                    <MoreHorizontal size={21} />
                    Other
                </button>

            </div>

            <div className="sc-extras-grid">

                {[
                    ["wide", "WD +"],
                    ["no-ball", "NB +"],
                    ["bye", "BYE"],
                    ["leg-bye", "LB"]
                ].map(([type, label]) => (

                    <button
                        key={type}
                        disabled={disabled}
                        className="sc-extra-button"
                        onClick={() => onExtras(type)}
                    >
                        {label}
                    </button>

                ))}

            </div>

            <div className="sc-action-grid">

                <button
                    disabled={disabled}
                    onClick={onStrikeChange}
                >
                    <ArrowLeftRight size={19} />
                    Change strike
                </button>

                <button onClick={onUndo}>
                    <Undo2 size={19} />
                    Undo
                </button>

                <button onClick={onHistory}>
                    <History size={19} />
                    History
                </button>

            </div>

        </div>
    );
}