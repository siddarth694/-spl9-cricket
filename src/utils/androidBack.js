// Keep native navigation inside the bundled app. Never clear scoring storage.
export function backDecision(path, canGoBack, index) {
    if (/^\/(?:matches\/[^/]+\/scoring\/?|scoring-demo\/?|matches\/[^/]+\/setup\/?)$/.test(path)) return 'scoring';
    if (path === '/' || !path) return 'exit';
    if (/^\/matches\/[^/]+\/live\/?$/.test(path)) return 'matches';
    return canGoBack && Number.isInteger(index) && index > 0 ? 'history' : 'home';
}
export async function installAndroidBack() {
    const [{App}, {Capacitor}] = await Promise.all([import('@capacitor/app'), import('@capacitor/core')]);
    if (!Capacitor.isNativePlatform()) return;
    let busy = false;
    await App.addListener('backButton', async ({canGoBack}) => {
        if (busy || document.getElementById("spl-native-launch")) return;
        busy = true;
        try {
            const path = location.hash.slice(1).split('?')[0] || '/';
            const action = backDecision(path, canGoBack, history.state?.idx);
            if (action === 'scoring') {
                // Existing scoring beforeunload guard vetoes navigation while dirty/saving.
                if (!window.dispatchEvent(new Event('beforeunload', {cancelable:true}))) {
                    window.alert('Scoring changes are pending. Wait for saving or synchronization before leaving.');
                    return;
                }
                if (window.confirm('Leave scoring and return to matches?')) location.replace('#/matches');
            } else if (action === 'exit') {
                if (window.confirm('Exit SPL?')) await App.exitApp();
            } else if (action === 'matches') location.replace('#/matches');
            else if (action === 'history') history.back();
            else location.replace('#/');
        } finally {
            // Suppress rapid duplicate back events during route transitions.
            setTimeout(() => { busy = false; }, 350);
        }
    });
}
