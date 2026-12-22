// Opt-in diagnostics only. No network requests or database writes.
export function liveTrace(stage, fields = {}) {
    if (typeof window === 'undefined' || !/[?&]splTrace=1(?:&|$)/.test(window.location.hash + window.location.search)) return;
    const line = `${new Date().toISOString().slice(11,23)} ${stage} ${JSON.stringify(fields)}`;
    console.info('[SPL latency]', line);
    let panel = document.getElementById('spl-latency-trace');
    if (!panel) {
        panel = document.createElement('pre'); panel.id = 'spl-latency-trace';
        panel.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:2147483647;max-height:26vh;overflow:hidden;pointer-events:none;background:#111;color:#fff;font:10px monospace;white-space:pre-wrap;margin:0;padding:6px';
        document.body.appendChild(panel);
    }
    panel.textContent = [...panel.textContent.split('\n').filter(Boolean),line].slice(-8).join('\n');
}
