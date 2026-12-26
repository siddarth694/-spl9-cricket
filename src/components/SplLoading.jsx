import crest from '../assets/native-crest-layer.webp';
import '../styles/splLoading.css';
export default function SplLoading(){return <div className="spl-loading-screen" role="status"><img src={crest} alt="SPL"/><strong>Suraiahpalli Premier League</strong><span className="spl-loading-track" aria-hidden="true"><i/></span><small>Getting the game ready…</small></div>}
