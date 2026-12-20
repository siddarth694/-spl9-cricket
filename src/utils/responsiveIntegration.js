/* ==================================================
   SPL — RESPONSIVE SCROLLING INTEGRATION
================================================== */

const STYLE_ID = "spl-responsive-integration";

const CSS = `
/* GLOBAL RESPONSIVE FOUNDATION */

html {
    width: 100%;
    max-width: 100%;
}

body {
    min-width: 0 !important;
    max-width: 100%;
    margin: 0;
}

#root,
.spl-app,
.spl-app-body,
.spl-content-column,
.spl-main,
.spl-page {
    min-width: 0 !important;
    box-sizing: border-box;
}

.spl-main,
.spl-page {
    max-width: 100%;
}

/* NORMAL SCORING MODE */

.v3-app.pitch-advanced:not(.pitch-focused) {
    position: relative !important;
    inset: auto !important;

    width: 100% !important;
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;

    overflow: visible !important;
    box-sizing: border-box;
}

.v3-app.pitch-advanced:not(.pitch-focused)
.v3-content {
    flex: none !important;

    width: 100%;
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;

    overflow: visible !important;
}

.v3-app.pitch-advanced:not(.pitch-focused)
.v3-main-score {
    flex: none !important;
    min-height: 0 !important;
    overflow: visible !important;
}

.v3-app.pitch-advanced:not(.pitch-focused)
.v3-controls {
    position: static !important;
    bottom: auto !important;
    margin-top: 0 !important;
}

/* GLOBAL NAVIGATION SPACING */

html.spl-scoring-active:not(.pitch-focus-mode)
.spl-main {
    padding-bottom: calc(
        var(--spl-mobile-nav-height, 0px) + 12px
    ) !important;
}

/* SCORING CONTENT */

.v3-app .v3-scoreboard,
.v3-app .v3-statistics,
.v3-app .v3-controls,
.v3-app .v3-tabs {
    min-width: 0;
    max-width: 100%;
    box-sizing: border-box;
    flex-shrink: 0;
}

.v3-app .v3-extra-grid,
.v3-app .v3-run-grid {
    grid-template-columns:
        repeat(4, minmax(0, 1fr)) !important;
}

.v3-app .v3-action-grid {
    grid-template-columns:
        repeat(3, minmax(0, 1fr)) !important;
}

.v3-app .v3-tabs {
    grid-template-columns:
        repeat(4, minmax(0, 1fr)) !important;
}

.v3-app .v3-brand {
    min-width: 0;
    overflow: hidden;
}

.v3-app .v3-brand strong,
.v3-app .v3-brand small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.v3-app button {
    min-width: 0;
}

/* FOCUS MODE */

html.pitch-focus-mode,
html.pitch-focus-mode body {
    overflow: hidden !important;
}

html.pitch-focus-mode
.v3-app.pitch-focused {
    position: fixed !important;
    inset: 0 !important;

    width: 100% !important;
    max-width: none !important;

    height: var(
        --spl-viewport-height,
        100dvh
    ) !important;

    max-height: var(
        --spl-viewport-height,
        100dvh
    ) !important;

    min-height: 0 !important;
    overflow: hidden !important;

    margin: 0 !important;
    z-index: 10000 !important;
}

html.pitch-focus-mode
.v3-app.pitch-focused .v3-content {
    flex: 1 1 0% !important;
    min-height: 0 !important;

    overflow-x: hidden !important;
    overflow-y: auto !important;

    overscroll-behavior-y: contain;
    -webkit-overflow-scrolling: touch;
}

html.pitch-focus-mode
.v3-app.pitch-focused .v3-main-score {
    flex: 1 0 auto !important;
    min-height: min-content !important;
}

html.pitch-focus-mode
.v3-app.pitch-focused .v3-controls {
    position: static !important;
}

/* WORKFLOW SCREENS */

.v3-app .v3-step,
.v3-app .aum-screen,
.v3-app .ud-screen,
.v3-app .pr-screen,
.v3-app .hc-screen,
.v3-app .cp-screen,
.v3-app .so-setup {
    min-width: 0;
    max-width: 100%;
    max-height: none;
    flex-shrink: 0;
}

/* MOBILE */

@media (max-width: 640px) {

    .spl-main {
        padding-inline: 8px !important;
    }

    .v3-app .v3-content {
        padding-inline: 5px !important;
    }

    .v3-app .v3-topbar {
        gap: 4px !important;
        padding-inline: 5px !important;
    }

    .v3-app .v3-icon-button {
        flex-shrink: 0;
    }

    .v3-app .v3-table {
        width: 100%;
        table-layout: fixed;
    }

    .v3-app .v3-table th,
    .v3-app .v3-table td {
        overflow-wrap: anywhere;
    }

    .v3-app .v3-tabs button {
        font-size: 10px;
        white-space: normal;
    }
}

/* EXTRA NARROW DEVICES */

@media (max-width: 350px) {

    .spl-main {
        padding-inline: 4px !important;
    }

    .v3-app .v3-content {
        padding-inline: 3px !important;
    }

    .v3-app .v3-topbar {
        gap: 3px !important;
    }

    .v3-app .v3-brand strong {
        font-size: 9px !important;
    }

    .v3-app .v3-brand small {
        font-size: 8px !important;
    }

    .v3-app .v3-icon-button {
        width: 28px !important;
        height: 28px !important;
    }

    .v3-app .v3-tabs button {
        font-size: 9px !important;
    }
}

/* LANDSCAPE AND SHORT SCREENS */

@media (max-height: 500px) {

    .v3-app .v3-controls {
        position: static !important;
    }

    .v3-app .v3-topbar {
        flex-shrink: 0;
    }
}
`;

let cleanupIntegration = null;

export function initializeResponsiveIntegration() {

    if (cleanupIntegration) {
        cleanupIntegration();
    }

    const root = document.documentElement;

    /* Inject responsive CSS */

    let style = document.getElementById(STYLE_ID);

    if (!style) {
        style = document.createElement("style");
        style.id = STYLE_ID;
        document.head.appendChild(style);
    }

    style.textContent = CSS;

    let frame = 0;
    let observedNav = null;

    const resizeObserver = new ResizeObserver(() => {
        scheduleUpdate();
    });

    /* Update actual viewport measurements */

    function updateLayout() {

        const viewport = window.visualViewport;

        const height = Math.round(
            viewport?.height || window.innerHeight
        );

        const width = Math.round(
            viewport?.width || window.innerWidth
        );

        root.style.setProperty(
            "--spl-viewport-height",
            `${height}px`
        );

        root.style.setProperty(
            "--spl-viewport-width",
            `${width}px`
        );

        /* Detect scoring page */

        const scoringApp = document.querySelector(
            ".v3-app.pitch-advanced"
        );

        root.classList.toggle(
            "spl-scoring-active",
            Boolean(scoringApp)
        );

        /* Measure mobile navigation */

        const nav = document.querySelector(
            'nav[aria-label="Mobile navigation"]'
        );

        if (observedNav !== nav) {

            if (observedNav) {
                resizeObserver.unobserve(observedNav);
            }

            observedNav = nav;

            if (nav) {
                resizeObserver.observe(nav);
            }
        }

        let navHeight = 0;

        if (nav) {

            const css = getComputedStyle(nav);
            const rect = nav.getBoundingClientRect();

            if (
                css.display !== "none" &&
                css.visibility !== "hidden" &&
                rect.height > 0 &&
                (
                    css.position === "fixed" ||
                    css.position === "sticky"
                )
            ) {
                navHeight = Math.ceil(rect.height);
            }
        }

        root.style.setProperty(
            "--spl-mobile-nav-height",
            `${navHeight}px`
        );
    }

    function scheduleUpdate() {

        if (frame) return;

        frame = requestAnimationFrame(() => {
            frame = 0;
            updateLayout();
        });
    }

    /* Monitor screen resizing */

    window.addEventListener(
        "resize",
        scheduleUpdate
    );

    window.addEventListener(
        "orientationchange",
        scheduleUpdate
    );

    window.visualViewport?.addEventListener(
        "resize",
        scheduleUpdate
    );

    /* Detect React page navigation */

    const observer = new MutationObserver(() => {
        scheduleUpdate();
    });

    observer.observe(
        document.getElementById("root") || document.body,
        {
            childList: true,
            subtree: true
        }
    );

    updateLayout();

    console.log(
        "[SPL] Responsive integration initialized."
    );

    /* Cleanup */

    cleanupIntegration = () => {

        observer.disconnect();
        resizeObserver.disconnect();

        window.removeEventListener(
            "resize",
            scheduleUpdate
        );

        window.removeEventListener(
            "orientationchange",
            scheduleUpdate
        );

        window.visualViewport?.removeEventListener(
            "resize",
            scheduleUpdate
        );

        if (frame) {
            cancelAnimationFrame(frame);
        }

        root.classList.remove("spl-scoring-active");

        root.style.removeProperty(
            "--spl-viewport-height"
        );

        root.style.removeProperty(
            "--spl-viewport-width"
        );

        root.style.removeProperty(
            "--spl-mobile-nav-height"
        );

        document.getElementById(STYLE_ID)?.remove();

        cleanupIntegration = null;
    };

    return cleanupIntegration;
}