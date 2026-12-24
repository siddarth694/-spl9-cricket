import {useSeason} from "../context/SeasonContext.jsx";
import {ArchiveStats} from "./ArchiveSections.jsx";
import SeasonStats from "../components/analytics/SeasonStats.jsx";
export default function SeasonStatisticsPage(){const {archive,season}=useSeason();return <section><h1 className="text-2xl font-bold">Season Statistics · SPL {season.number}</h1>{archive?<ArchiveStats/>:<SeasonStats/>}</section>}