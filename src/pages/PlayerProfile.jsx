import { archiveNumbers } from '../archive/data.js';
import { historicalPlayers } from '../archive/legacy.js';
import { readAnalyticsDocument } from '../utils/analyticsServerRead.js';

import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import {
    collection,
    doc,
    getDocFromServer,
    getDocsFromServer,
    query,
    where
} from 'firebase/firestore';

import { db } from '../firebase.js';
import { SEASON_CATALOG, seasonId } from '../utils/season.js';
import { readAnalyticsScore } from '../utils/playerAnalytics.js';
import { careerProfile } from '../utils/careerAnalytics.js';

import ShotAnalytics from '../components/scoring/ShotAnalytics.jsx';

import '../styles/playerAnalytics.css';
import '../styles/leaderboardsClassic.css';

const fmt = v =>
    v == null
        ? '—'
        : typeof v === 'number' && !Number.isInteger(v)
            ? v.toFixed(2)
            : v;

function Metrics({ data }) {
    return (
        <dl className="pa-metrics">
            {Object.entries(data).map(([k, v]) => (
                <div key={k}>
                    <dt>{k}</dt>
                    <dd>{fmt(v)}</dd>
                </div>
            ))}
        </dl>
    );
}

export default function PlayerProfile() {

    const { playerId } = useParams();

    const [tab, setTab] = useState('Overview');
    const [season, setSeason] = useState('all');
    const [retry, setRetry] = useState(0);
    const [snapshot, setSnapshot] = useState(null);

    const scope = 'competitive';

    useEffect(() => {
        setTab('Overview');
    }, [playerId]);

    useEffect(() => {

        let active = true;

        setSnapshot(null);

        (async () => {

            const records = [];
            const registrations = [];
            const errors = [];

            const availableSeasons = SEASON_CATALOG.filter(
                s =>
                    ['active', 'archived'].includes(s.status) &&
                    !archiveNumbers.includes(s.number)
            );

            for (const s of availableSeasons) {

                if (!active) return;

                const sid = seasonId(s.number);

                try {

                    const a = await getDocFromServer(
                        doc(db, 'auction', sid)
                    );

                    const p = a.data()?.players?.find(
                        p => String(p.id) === playerId
                    );

                    if (p) {
                        registrations.push({
                            ...p,
                            season: s.number
                        });
                    }

                } catch {
                    errors.push(`${sid} registration`);
                }

                try {

                    const ms = await getDocsFromServer(
                        query(
                            collection(db, 'matches'),
                            where('tournamentId', '==', sid)
                        )
                    );

                    for (const d of ms.docs) {

                        if (!active) return;

                        const m = {
                            ...d.data(),
                            id: d.id
                        };

                        if (
                            !['completed','live','interrupted'].includes(m.status) ||
                            !(m.scoringVersion > 0) ||
                            !['league', 'semifinal', 'final']
                                .includes(m.stage)
                        ) {
                            continue;
                        }

                        try {

                            const score =
                                await readAnalyticsDocument(
                                    doc(db, 'scorecards', m.id)
                                );

                            records.push({
                                ...readAnalyticsScore(
                                    m,
                                    score.data()
                                ),
                                season: s.number
                            });

                        } catch {
                            errors.push(m.id);
                        }
                    }

                } catch {
                    errors.push(`${sid} matches`);
                }
            }

            if (active) {
                setSnapshot({
                    records,
                    registrations,
                    errors,
                    playerId,
                    scope,
                    retry
                });
            }

        })();

        return () => {
            active = false;
        };

    }, [playerId, scope, retry]);

    const current =
        snapshot?.playerId === playerId &&
        snapshot?.scope === scope &&
        snapshot?.retry === retry;

    const records = current ? snapshot.records : [];

    const selected = useMemo(
        () => records.filter(
            r => season === 'all' ||
                String(r.season) === season
        ),
        [records, season]
    );

    const c = useMemo(
        () => careerProfile(selected, playerId),
        [selected, playerId]
    );

    const registration = current
        ? [...snapshot.registrations]
            .sort((a, b) => b.season - a.season)[0]
        : null;

    const historical = archiveNumbers
        .map(n => ({
            n,
            p: historicalPlayers(n).find(
                p => p.id === playerId
            )
        }))
        .filter(x => x.p);

    const name =
        registration?.name ??
        c.p?.name ??
        c.l?.name ??
        historical[0]?.p.name;

    const hs = historical.filter(
        x => season === 'all' ||
            String(x.n) === season
    );

    const sum = (k, live) => {

        const vals = [
            ...hs.map(x => x.p[k]),
            live
        ].filter(v => v != null);

        return vals.length
            ? vals.reduce((a, b) => a + b, 0)
            : null;
    };

    const l = c.l;

    const runs = sum('runs', l?.runs);

    const wickets = sum(
        'wickets',
        l?.wickets
    );

    const balls = sum(
        'batBalls',
        l?.batBalls
    );

    const outs = sum(
        'outs',
        l?.outs
    );

    const bowlBalls = sum(
        'bowlBalls',
        l?.bowlBalls
    );

    const bowlRuns = sum(
        'bowlRuns',
        c.p?.bowl.conceded
    );

    const ratio = (a, b, m = 1) =>
        a != null && b > 0
            ? m * a / b
            : null;

    const highestValues = [
        ...hs.map(x => x.p.highest),
        l?.highest
    ].filter(v => v != null);

    const highest = highestValues.length
        ? Math.max(...highestValues)
        : null;

    const appearances = sum(
        'matches',
        c.matches.length || null
    );

    // Published historical MVP takes priority.
    // Different MVP scoring systems are not added together.

    const historicalMvp = sum(
        'historicalMvp',
        null
    );

    const mvpPoints =
        historicalMvp ??
        (l ? c.mvp : null);

    const mvpLabel = historicalMvp != null
        ? 'Historical MVP points'
        : 'MVP points';

    // Only display verified bowling figures.

    const bestBowling = c.p?.bowl.best ?? null;

    const batting = {

        Runs: runs,

        'Balls faced': balls,

        'Highest score': highest,

        Average: ratio(runs, outs),

        'Strike rate': ratio(runs, balls, 100),

        Fours: sum('fours', l?.fours),

        Sixes: sum('sixes', l?.sixes),

        Fifties: sum('fifties', l?.fifties),

        Hundreds: sum('hundreds', l?.hundreds)
    };

    const bowling = {

        Wickets: wickets,

        'Balls bowled': bowlBalls,

        'Runs conceded': bowlRuns,

        Average: ratio(bowlRuns, wickets),

        Economy: ratio(bowlRuns, bowlBalls, 6),

        'Strike rate': ratio(bowlBalls, wickets),

        Maidens: sum('maidens', l?.maidens),

        'Best bowling': bestBowling
    };

    const fielding = {

        Catches: sum('catches', l?.catches),

        Stumpings: sum('stumpings', l?.stumpings),

        'Run-out involvements': sum(
            'runOuts',
            l?.runOuts
        )
    };

    // Dynamic visibility for scorecard-based features.

    const hasMatches = c.matches.length > 0;

    const hasDeliveries =
        Array.isArray(c.deliveries) &&
        c.deliveries.length > 0;

    const hasBattingForm =
        (c.p?.batting?.length ?? 0) > 0;

    const hasBowlingForm =
        (c.p?.bowling?.length ?? 0) > 0;

    const tabs = [

        'Overview',

        'Batting',

        'Bowling',

        'Fielding',

        ...(hasMatches ? ['Matches'] : []),

        'Seasons',

        ...(hasDeliveries ? ['Wagon wheel'] : [])
    ];

    const activeTab = tabs.includes(tab)
        ? tab
        : 'Overview';

    const teams = [
        ...new Set([
            ...hs.flatMap(
                x => x.p.teams.map(t => t[1])
            ),
            ...(l?.teams ?? []).map(t => t[1])
        ])
    ];

    const availableSeasonNumbers = [
        ...new Set([
            ...archiveNumbers,

            ...SEASON_CATALOG.filter(
                s => ['active', 'archived']
                    .includes(s.status)
            ).map(s => s.number)
        ])
    ].sort((a, b) => a - b);

    return (

        <section className="lb-classic pa-profile min-w-0">

            <Link to="/players">
                ← Players
            </Link>

            <h1 className="text-2xl font-bold">
                {name ?? 'Player profile'}
            </h1>

            <p className="spl-muted">
                {registration?.role ?? 'Career statistics'}
                {' · SPL'}
            </p>

            <div className="spl-card pa-panel">

                {/* Season selector */}

                <div className="lb-toolbar">

                    <select
                        aria-label="Profile season"
                        value={season}
                        onChange={e => {
                            setSeason(e.target.value);
                            setTab('Overview');
                        }}
                    >

                        <option value="all">
                            All Seasons
                        </option>

                        {availableSeasonNumbers.map(n => (

                            <option key={n} value={n}>
                                SPL {n}
                            </option>

                        ))}

                    </select>

                    <button
                        onClick={() => setRetry(n => n + 1)}
                    >
                        Refresh
                    </button>

                </div>

                {/* Profile navigation */}

                <div className="lb-tabs pa-profile-tabs">

                    {tabs.map(t => (

                        <button
                            key={t}
                            aria-pressed={activeTab === t}
                            onClick={() => setTab(t)}
                        >
                            {t}
                        </button>

                    ))}

                </div>

                {!current ? (

                    <p role="status">
                        Loading player statistics…
                    </p>

                ) : !name ? (

                    <p>
                        Player not found in available seasons.
                    </p>

                ) : (

                    <>

                        {snapshot.errors.length > 0 && (

                            <p role="alert">
                                Some official records are
                                unavailable. Showing available
                                statistics only.
                            </p>

                        )}

                        {/* Overview */}

                        {activeTab === 'Overview' && (

                            <>

                                <Metrics
                                    data={{
                                        Matches: appearances,

                                        Runs: runs,

                                        Wickets: wickets,

                                        'Highest score': highest,

                                        'Best bowling': bestBowling,

                                        [mvpLabel]: mvpPoints
                                    }}
                                />

                                <p>
                                    <strong>Teams:</strong>
                                    {' '}
                                    {teams.join(', ') || '—'}
                                </p>

                                {/* Recent form only when available */}

                                {hasBattingForm && (

                                    <>

                                        <h3>
                                            Recent batting form
                                        </h3>

                                        <p>
                                            {c.p.batting
                                                .slice(-5)
                                                .map(
                                                    r =>
                                                        `${r.runs}${r.out ? '' : '*'}`
                                                )
                                                .join(' · ')}
                                        </p>

                                    </>

                                )}

                                {hasBowlingForm && (

                                    <>

                                        <h3>
                                            Recent bowling form
                                        </h3>

                                        <p>
                                            {c.p.bowling
                                                .slice(-5)
                                                .map(
                                                    r =>
                                                        `${r.wickets}/${r.runs}`
                                                )
                                                .join(' · ')}
                                        </p>

                                    </>

                                )}

                            </>

                        )}

                        {/* Batting */}

                        {activeTab === 'Batting' && (

                            <Metrics data={batting} />

                        )}

                        {/* Bowling */}

                        {activeTab === 'Bowling' && (

                            <Metrics data={bowling} />

                        )}

                        {/* Fielding */}

                        {activeTab === 'Fielding' && (

                            <Metrics data={fielding} />

                        )}

                        {/* Matches */}

                        {activeTab === 'Matches' &&
                            hasMatches && (

                            <div className="pa-scroll">

                                <table>

                                    <thead>

                                        <tr>

                                            {[
                                                'Season',
                                                'Match',
                                                'Date',
                                                'Runs',
                                                'Wickets'
                                            ].map(t => (

                                                <th key={t}>
                                                    {t}
                                                </th>

                                            ))}

                                        </tr>

                                    </thead>

                                    <tbody>

                                        {c.matches.map(r => (

                                            <tr key={r.match.id}>

                                                <td>
                                                    SPL {r.season}
                                                </td>

                                                <td>
                                                    {r.innings
                                                        .map(
                                                            i =>
                                                                i.battingTeamName
                                                        )
                                                        .join(' vs ')}
                                                </td>

                                                <td>
                                                    {String(
                                                        r.match.scheduledAt ??
                                                        '—'
                                                    )}
                                                </td>

                                                <td>
                                                    {c.p?.batting
                                                        .filter(
                                                            i =>
                                                                i.matchId ===
                                                                r.match.id
                                                        )
                                                        .reduce(
                                                            (n, i) =>
                                                                n + i.runs,
                                                            0
                                                        ) ?? 0}
                                                </td>

                                                <td>
                                                    {c.p?.bowling
                                                        .filter(
                                                            i =>
                                                                i.matchId ===
                                                                r.match.id
                                                        )
                                                        .reduce(
                                                            (n, i) =>
                                                                n + i.wickets,
                                                            0
                                                        ) ?? 0}
                                                </td>

                                            </tr>

                                        ))}

                                    </tbody>

                                </table>

                            </div>

                        )}

                        {/* Season history */}

                       {activeTab === 'Seasons' && (
    <div className="pa-scroll pa-season-history">

                                <table>

                                    <thead>

                                        <tr>

                                            {[
                                                'Season',
                                                'Matches',
                                                'Runs',
                                                'Wickets',
                                                'MVP',
                                                'Teams'
                                            ].map(t => (

                                                <th key={t}>
                                                    {t}
                                                </th>

                                            ))}

                                        </tr>

                                    </thead>

                                    <tbody>

                                        {hs.map(({ n, p }) => (

                                            <tr key={n}>

                                                <td>SPL {n}</td>

                                                <td>
                                                    {fmt(p.matches)}
                                                </td>

                                                <td>
                                                    {fmt(p.runs)}
                                                </td>

                                                <td>
                                                    {fmt(p.wickets)}
                                                </td>

                                                <td>
                                                    {fmt(p.historicalMvp)}
                                                </td>

                                                <td>
                                                    {p.teams
                                                        .map(t => t[1])
                                                        .join(', ')}
                                                </td>

                                            </tr>

                                        ))}

                                        {SEASON_CATALOG

                                            .filter(
                                                s =>
                                                    ['active', 'archived']
                                                        .includes(s.status) &&
                                                    !archiveNumbers
                                                        .includes(s.number)
                                            )

                                            .filter(
                                                s =>
                                                    season === 'all' ||
                                                    String(s.number) === season
                                            )

                                            .map(s => {

                                                const x = careerProfile(
                                                    records.filter(
                                                        r =>
                                                            r.season ===
                                                            s.number
                                                    ),
                                                    playerId
                                                );

                                                const registered =
                                                    snapshot.registrations
                                                        .some(
                                                            p =>
                                                                p.season ===
                                                                s.number
                                                        );

                                                if (
                                                    !registered &&
                                                    !x.matches.length
                                                ) {
                                                    return null;
                                                }

                                                return (

                                                    <tr key={s.number}>

                                                        <td>
                                                            SPL {s.number}
                                                        </td>

                                                        <td>
                                                            {fmt(
                                                                x.matches.length
                                                            )}
                                                        </td>

                                                        <td>
                                                            {fmt(
                                                                x.p?.bat.runs
                                                            )}
                                                        </td>

                                                        <td>
                                                            {fmt(
                                                                x.p?.bowl.wickets
                                                            )}
                                                        </td>

                                                        <td>
                                                            {fmt(
                                                                x.l
                                                                    ? x.mvp
                                                                    : null
                                                            )}
                                                        </td>

                                                        <td>
                                                            {x.l?.teams
                                                                .map(
                                                                    t => t[1]
                                                                )
                                                                .join(', ') ||
                                                                '—'}
                                                        </td>

                                                    </tr>

                                                );

                                            })}

                                    </tbody>

                                </table>

                                <small>
                                    Historical and scorecard MVP
                                    points use different scoring
                                    systems.
                                </small>

                            </div>

                        )}

                        {/* Wagon wheel */}

                        {activeTab === 'Wagon wheel' &&
                            hasDeliveries && (

                            <ShotAnalytics
                                innings={{
                                    deliveries: c.deliveries
                                }}
                            />

                        )}

                        <small>
                            Statistics are based on available
                            official and historical records.
                            A dash indicates unavailable data.
                        </small>

                    </>

                )}

            </div>

        </section>

    );

}