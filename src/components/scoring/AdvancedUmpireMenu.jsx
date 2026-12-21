import { automaticDls, dlsMinimumOvers } from "../../utils/automaticDls.js";
import { useState } from "react";
// D36_UMPIRE_INTEGRATION

import {
    ShieldCheck, CloudRain,
    MinusCircle,
    Ban,
    CircleStop,
    Repeat,
    ArrowLeftRight,
    ChevronRight,
    ArrowLeft
} from "lucide-react";

import {
    getCurrentInnings,
    getInningsSummary
} from "../../utils/inningsEngine";

import {
    getCommentaryBadge
} from "../../utils/commentaryEngine";

import "../../styles/advancedUmpireMenu.css";

export default function AdvancedUmpireMenu({
    session,
    canCorrect,
    canDeadBall,
    onDeadBall,
    canOverthrow,
    onOverthrow,
    onCorrection,
    onStrike,
    onDls,
    onBack
}) {
    const innings = getCurrentInnings(session.state);
    const summary = getInningsSummary(innings);
    const [showDls, setShowDls] = useState(false);
    const [kind, setKind] = useState("revised");
    const [allocation, setAllocation] = useState(String(innings.maxBalls));

    const minimum = dlsMinimumOvers(innings);
    const [minimumChoice, setMinimumChoice] = useState(String(minimum));
    const [minimumSaved, setMinimumSaved] = useState(false);
    const [approved, setApproved] = useState(false);
    const [confirmRemove, setConfirmRemove] = useState(false);
    const first = session.state.innings[0];
    const dlsAvailable = onDls && innings.number === 2 && ["scoring", "awaiting-batter", "awaiting-bowler", "awaiting-openers"].includes(session.state.status);
    let calculated, dlsError;
    if(dlsAvailable) try { calculated=automaticDls(first,innings,kind === "revised" ? Number(allocation) : innings.maxBalls); } catch(e){dlsError=e.message;}
    function submitDls(e) {
        e.preventDefault();
        if (!dlsAvailable || !approved || !calculated || (kind === "abandoned" && !calculated.eligible)) return;
        onDls({type:"verified-dls", kind, source:"ICC Standard Edition automatic", automatic:true, umpireApproved:true,
            atBalls:innings.legalBalls, atRuns:innings.runs, atWickets:innings.wickets,
            previousMaxBalls:innings.maxBalls, previousTarget:innings.target,
            firstRuns:first.runs, firstBalls:first.legalBalls, firstWickets:first.wickets,
            ...(kind === "revised" ? {allocatedBalls:Number(allocation), target:calculated.target} : {parScore:calculated.par})});
    }

    const canScore = session.state.status === "scoring";

    const striker =
        innings.batting[innings.strikerId];

    const nonStriker =
        innings.batting[innings.nonStrikerId];

    const recent = innings.currentOver.slice(-6);

    const actions = [
        {
            id: "short-run",
            title: "Short Run",
            description: "Deduct incomplete running runs",
            icon: MinusCircle,
            tone: "amber",
            enabled: Boolean(canCorrect),
            unavailable: "No eligible running runs",
            onClick: () => onCorrection("Short Run")
        },
        {
            id: "disallowed-runs",
            title: "Disallowed Runs",
            description: "Remove runs disallowed by umpire",
            icon: Ban,
            tone: "red",
            enabled: Boolean(canCorrect),
            unavailable: "No eligible running runs",
            onClick: () => onCorrection("Disallowed Run")
        },
        {
            id: "dead-ball",
            title: "Dead Ball",
            description: "Cancel delivery or retain valid runs",
            icon: CircleStop,
            tone: "blue",
            enabled: Boolean(canDeadBall),
            unavailable: "No eligible latest delivery",
            onClick: onDeadBall
        },
        {
            id: "overthrow",
            title: "Overthrow",
            description: "Running runs and boundary allowance",
            icon: Repeat,
            tone: "purple",
            enabled: Boolean(canOverthrow),
            unavailable: "No eligible latest delivery",
            onClick: onOverthrow
        },
        {
            id: "strike",
            title: "Correct Strike",
            description: "Confirm actual batting ends",
            icon: ArrowLeftRight,
            tone: "teal",
            enabled:
                canScore &&
                Boolean(striker && nonStriker),
            unavailable: "Two active batters required",
            onClick: onStrike
        }
    ];

    return (
        <section className="aum-screen">

            <header className="aum-heading">
                <div className="aum-heading-icon">
                    <ShieldCheck size={27} />
                </div>

                <div>
                    <h2>Umpire Decisions</h2>
                    <p>Match rulings and corrections</p>
                </div>
            </header>

            <section className="aum-score-card">

                <div className="aum-score-top">
                    <span>{innings.battingTeamName}</span>
                    <span>Innings {innings.number}</span>
                </div>

                <div className="aum-score-main">
                    <strong>
                        {innings.runs}/{innings.wickets}
                    </strong>

                    <div>
                        <strong>{summary.overs}{innings.dls?.kind === "revised" ? `/${Math.floor(innings.maxBalls/innings.ballsPerOver)}.${innings.maxBalls%innings.ballsPerOver}` : ""}</strong>
                        <small>OVERS</small>
                    </div>
                </div>

                {innings.target != null && (
                    <div className="aum-target">
                        {innings.dls?.kind === "revised" ? "DLS revised target" : "Target"} {innings.target}
                        {" · Need "}
                        {summary.runsRequired}
                        {" from "}
                        {summary.ballsRemaining}
                        {" balls"}
                    </div>
                )}

                {innings.freeHit && (
                    <div className="aum-freehit">
                        FREE HIT ACTIVE
                    </div>
                )}

                <div className="aum-batters">

                    <div>
                        <small>STRIKER</small>
                        <strong>
                            {striker?.name ?? "—"} *
                        </strong>
                    </div>

                    <div>
                        <small>NON-STRIKER</small>
                        <strong>
                            {nonStriker?.name ?? "—"}
                        </strong>
                    </div>

                </div>

                <div className="aum-over">
                    <small>THIS OVER</small>

                    <div className="aum-balls">
                        {Array.from(
                            { length: 6 },
                            (_, index) => {
                                const ball = recent[index];

                                return (
                                    <span
                                        key={index}
                                        data-kind={
                                            ball?.wicketCount
                                                ? "wicket"
                                                : ball?.isFour ||
                                                  ball?.isSix
                                                    ? "boundary"
                                                    : "normal"
                                        }
                                    >
                                        {ball
                                            ? getCommentaryBadge(ball)
                                            : "–"}
                                    </span>
                                );
                            }
                        )}
                    </div>
                </div>

            </section>

            <div className="aum-section-label">
                SELECT DECISION
            </div>

            {dlsAvailable && <section className="aum-dls">
                <button type="button" className="aum-action" data-tone="teal" aria-expanded={showDls} onClick={() => setShowDls(v => !v)}><div className="aum-action-icon"><CloudRain size={23}/></div><div className="aum-action-info"><strong>Rain interruption / DLS</strong><small>{innings.dls ? "Revision active" : "Par score and revised target"}</small></div><ChevronRight size={19}/></button>
                {showDls && <form className="aum-dls-body" onSubmit={submitDls}>
                    <small>Standard Edition · automatic</small>
                    <label>Minimum overs for DLS result<select value={minimumChoice} disabled={Boolean(innings.dls)} onChange={e=>{setMinimumChoice(e.target.value);setApproved(false);setMinimumSaved(false);}}>{Array.from({length:Math.floor((innings.dls?.originalMaxBalls ?? innings.maxBalls)/innings.ballsPerOver)},(_,i)=><option key={i+1} value={i+1}>{i+1} overs</option>)}</select></label>
                    {Number(minimumChoice)!==minimum && !innings.dls && <button type="button" className="aum-dls-primary" onClick={()=>{const next=onDls({type:"set-dls-minimum",minimumOvers:Number(minimumChoice),umpireApproved:true});if(next){setMinimumSaved(true);setApproved(false);}}}>Confirm minimum overs (umpire approval)</button>}
                    <small role="status">{minimumSaved && Number(minimumChoice)===minimum ? `Minimum saved: ${minimum} overs. Continue with DLS below.` : `Current minimum: ${minimum} overs. Confirm changes before applying DLS.`}</small>
                    <div className="aum-dls-metrics"><div><small>Current score</small><strong>{innings.runs}/{innings.wickets}</strong></div><div><small>Par score</small><strong>{calculated?.par ?? "—"}</strong></div></div>
                    {calculated && <strong className="aum-dls-margin">{calculated.margin===0?'Level':`${Math.abs(calculated.margin)} runs ${calculated.margin>0?'ahead':'behind'}`}</strong>}
                    <div className="aum-dls-options">{[["revised","Revise overs"],["abandoned","End match"]].map(([value,label])=><button type="button" key={value} aria-pressed={kind===value} onClick={()=>{setKind(value);setApproved(false);setConfirmRemove(false);}}>{label}</button>)}</div>
                    {kind === "revised" && <><label>New total overs<select value={allocation} onChange={e=>{setAllocation(e.target.value);setApproved(false);}}>{Array.from({length:Math.max(0,innings.maxBalls-Math.max(innings.legalBalls,minimum*innings.ballsPerOver)+1)},(_,i)=>innings.maxBalls-i).map(b=><option key={b} value={b}>{Math.floor(b/6)}.{b%6} overs ({b} balls)</option>)}</select></label><div className="aum-dls-metrics"><div><small>Revised target</small><strong>{calculated?.target ?? "—"}</strong></div><div><small>Balls remaining</small><strong>{Number(allocation)-innings.legalBalls}</strong></div></div></>}
                    {dlsError && <p role="alert">{dlsError}</p>}
                    {calculated && !calculated.eligible && <small>Provisional only. Minimum {minimum} overs required for a rain-stopped result.</small>}
                    <label className="aum-dls-check"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)}/> Umpire approved</label>
                    <button type="submit" className="aum-dls-primary" disabled={Number(minimumChoice)!==minimum||!approved||!calculated||(kind==='abandoned'&&!calculated.eligible)||(kind==='revised'&&Number(allocation)>=innings.maxBalls)}> {kind==='revised'?'Apply revised target':'Declare DLS result'}</button>
                    {innings.dls?.kind==='revised' && <><button type="button" className="aum-dls-remove" onClick={()=>setConfirmRemove(v=>!v)}>Remove DLS / return to normal scoring</button>{confirmRemove && <><p>Restore the original target and overs? All recorded deliveries will be kept.</p><button type="button" className="aum-dls-remove" onClick={()=>onDls({type:"remove-dls",umpireApproved:true,atBalls:innings.legalBalls,previousMaxBalls:innings.maxBalls,previousTarget:innings.target})}>Confirm umpire cancellation</button></>}</>}
                </form>}
            </section>}
            <div className="aum-actions">

                {actions.map(action => {
                    const Icon = action.icon;

                    return (
                        <button
                            key={action.id}
                            type="button"
                            className="aum-action"
                            data-tone={action.tone}
                            disabled={!action.enabled}
                            onClick={action.onClick}
                        >
                            <div className="aum-action-icon">
                                <Icon size={23} />
                            </div>

                            <div className="aum-action-info">
                                <strong>{action.title}</strong>

                                <small>
                                    {action.description}
                                </small>

                                {!action.enabled && (
                                    <span className="aum-unavailable">
                                        {action.unavailable}
                                    </span>
                                )}
                            </div>

                            <ChevronRight
                                size={19}
                                className="aum-chevron"
                            />
                        </button>
                    );
                })}

            </div>

            <div className="aum-notice">
                <ShieldCheck size={19} />

                <span>
                    Record only decisions confirmed
                    by the match umpire.
                </span>
            </div>

            <button
                type="button"
                className="aum-back"
                onClick={onBack}
            >
                <ArrowLeft size={18} />
                Return to scoring
            </button>

        </section>
    );
}
