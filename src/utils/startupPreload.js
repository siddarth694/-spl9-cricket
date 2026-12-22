// Build-time only: fetch route chunks without evaluating season-dependent modules.
export function startupPreloadPaths(bundle, base) {
    const chunks=Object.values(bundle).filter(item=>item.type==='chunk');
    const collect=(suffixes)=>{
        const seen=new Set();
        const visit=chunk=>{if(!chunk||seen.has(chunk.fileName))return;seen.add(chunk.fileName);for(const name of chunk.imports??[])visit(bundle[name]);};
        for(const suffix of suffixes)visit(chunks.find(c=>c.facadeModuleId?.replaceAll('\\','/').endsWith(suffix)));
        return [...seen].map(name=>base+name);
    };
    return {home:collect(['/src/main.jsx','/src/ApplicationShell.jsx','/src/pages/Dashboard.jsx']),live:collect(['/src/main.jsx','/src/pages/IsolatedSpectator.jsx']),other:collect(['/src/main.jsx','/src/ApplicationShell.jsx'])};
}
