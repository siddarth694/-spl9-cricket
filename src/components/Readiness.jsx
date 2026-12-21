import {useMatches} from '../context/MatchContext.jsx';
import {useTournament} from '../context/TournamentContext.jsx';
import {readiness} from '../utils/refinement.js';
import '../styles/approvedClassic.css';
export default function Readiness({data,live}){const m=useMatches(),t=useTournament();const rows=readiness(data,m.matches,t.initialized&&t.isLive&&!t.syncError,live&&m.isLive&&!m.syncError);return <section className="approved-classic"><article className="approved-card"><h2>Tournament readiness</h2>{rows.map(([label,ok,detail])=><div className="approved-row" key={label}><span>{ok?'✓':'○'} {label}</span><small className="approved-end">{detail} · {ok?'Ready':'Check'}</small></div>)}<small>Manual checks: confirm auction closure, verify backup, test scoring and live spectator connection before play.</small></article></section>}
