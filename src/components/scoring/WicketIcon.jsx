export default function WicketIcon({
    type,
    size = 38
}) {
    const common = {
        width: size,
        height: size,
        viewBox: "0 0 48 48",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 2.4,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": true
    };

    if (type === "bowled" || type === "hit-wicket") {
        return (
            <svg {...common}>
                <path d="M12 15V40 M20 15V40 M28 15V40" />
                <path d="M8 40H32" />
                <path d="M9 10L21 5 M25 8L36 13" />
                <circle cx="39" cy="23" r="5" />
                <path d="M30 22H33 M34 17L37 14" />
            </svg>
        );
    }

    if (
        type === "caught" ||
        type === "caught-and-bowled"
    ) {
        return (
            <svg {...common}>
                <circle cx="24" cy="10" r="5" />

                <path d="
                    M5 25L12 17
                    L19 25L24 31
                    L29 25L36 17
                    L43 25L34 39
                    H14Z
                " />

                <path d="M14 24L19 32 M34 24L29 32" />
            </svg>
        );
    }

    if (
        type === "stumped" ||
        type === "caught-behind"
    ) {
        return (
            <svg {...common}>
                <path d="
                    M12 38L6 24
                    Q4 18 9 18
                    L14 25
                    V9Q17 4 20 9
                    V19V6Q24 2 27 7
                    V19V10Q31 5 34 10
                    V22L38 15
                    Q43 13 42 19
                    L36 38Z
                " />

                <path d="M12 38H36V44H12Z" />

                <circle cx="24" cy="28" r="5" />
            </svg>
        );
    }

    if (type === "run-out") {
        return (
            <svg {...common}>
                <circle cx="20" cy="7" r="4" />
                <path d="M20 13L16 25L27 31L22 43" />
                <path d="M16 25L7 39" />
                <path d="M18 16L29 21L35 15" />
                <path d="M16 17L7 23" />
                <path d="M37 26V43 M43 26V43" />
                <path d="M36 22L45 18" />
            </svg>
        );
    }

    if (type === "lbw") {
        return (
            <svg {...common}>
                <path d="M19 4L29 4L31 22L26 38" />
                <path d="M19 4L17 24L15 39H26" />
                <rect x="17" y="19" width="12" height="18" rx="3" />
                <path d="M21 22V34 M25 22V34" />
                <circle cx="7" cy="27" r="4" />
                <path d="M32 12V42 M38 12V42 M44 12V42" />
            </svg>
        );
    }

    return (
        <svg {...common}>
            <circle cx="10" cy="24" r="3" />
            <circle cx="24" cy="24" r="3" />
            <circle cx="38" cy="24" r="3" />
        </svg>
    );
}