import {installStartupOverlay} from "./utils/startupOverlay.js";
// Start native artwork before importing Firebase or the application shell.
async function boot() {
    if (import.meta.env.MODE === "android") {
        const {startAndroidLaunch} = await import('./utils/androidLaunch.js');
        startAndroidLaunch();
    }
    if (!document.getElementById("spl-native-launch")) installStartupOverlay();
    await import('./bootstrap.jsx');
}
boot().catch(error => {
    const root = document.getElementById('root');
    root.textContent = 'Unable to open SPL. Check your connection.';
    const retry = document.createElement('button');
    retry.textContent = 'Retry loading'; retry.onclick = () => location.reload(); root.append(retry);
    window.dispatchEvent(new Event('spl:startup-error'));
    console.error(error);
});
