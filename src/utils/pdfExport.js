import { SEASON_NUMBER } from "./season.js";
import { jsPDF } from "jspdf";

// =====================================================
// COLORS
// =====================================================

const COLORS = {
    dark: [15, 23, 42],
    gold: [250, 204, 21],
    white: [255, 255, 255],
    text: [30, 41, 59],
    muted: [100, 116, 139],
    border: [148, 163, 184],
    light: [248, 250, 252],
    alternate: [241, 245, 249],
    blue: [37, 99, 235],
    green: [22, 163, 74],
    purple: [124, 58, 237],
    red: [220, 38, 38],
    orange: [217, 119, 6]
};

// =====================================================
// PLAYER CATEGORIES
// =====================================================

const CATEGORIES = [
    {
        role: "All Rounder",
        label: "ALL ROUNDERS",
        name: "All Rounders",
        color: COLORS.purple
    },
    {
        role: "Batsman",
        label: "BATSMEN",
        name: "Batsmen",
        color: COLORS.blue
    },
    {
        role: "Bowler",
        label: "BOWLERS",
        name: "Bowlers",
        color: COLORS.red
    },
    {
        role: "Next Gen",
        label: "NEXT GEN",
        name: "Next Gen",
        color: COLORS.green
    }
];

// =====================================================
// FORMAT POINTS
// =====================================================

function formatPoints(value) {
    return Number(value || 0).toLocaleString("en-IN");
}

// =====================================================
// HEX COLOR TO RGB
// =====================================================

function hexToRgb(hex) {

    if (!hex || typeof hex !== "string") {
        return COLORS.blue;
    }

    let value = hex.replace("#", "");

    if (value.length === 3) {
        value = value
            .split("")
            .map(char => char + char)
            .join("");
    }

    if (!/^[0-9a-fA-F]{6}$/.test(value)) {
        return COLORS.blue;
    }

    const number = parseInt(value, 16);

    return [
        (number >> 16) & 255,
        (number >> 8) & 255,
        number & 255
    ];
}

// =====================================================
// CREATE PDF
// =====================================================

function createDocument() {

    return new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4"
    });
}

// =====================================================
// AUTOMATIC TEXT FITTING
// =====================================================

function drawFittedText(
    doc,
    value,
    x,
    y,
    maxWidth,
    fontSize = 10,
    color = COLORS.text,
    fontStyle = "normal",
    align = "left"
) {

    const text = String(value ?? "");

    doc.setFont("helvetica", fontStyle);
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);

    const textWidth = doc.getTextWidth(text);

    if (textWidth > maxWidth && textWidth > 0) {

        doc.setFontSize(
            fontSize * maxWidth / textWidth
        );
    }

    doc.text(text, x, y, { align });
}

// =====================================================
// COMMON PDF HEADER
// =====================================================

function addHeader(doc, title) {

    const width = doc.internal.pageSize.getWidth();

    doc.setFillColor(...COLORS.dark);
    doc.rect(0, 0, width, 28, "F");

    doc.setFillColor(...COLORS.gold);
    doc.rect(0, 28, width, 1.2, "F");

    drawFittedText(
        doc,
        `SPL SEASON ${SEASON_NUMBER}`,
        width / 2,
        9,
        width - 20,
        23,
        COLORS.gold,
        "bold",
        "center"
    );

    drawFittedText(
        doc,
        "Suraiahpalli Premier League",
        width / 2,
        16,
        width - 20,
        12,
        COLORS.white,
        "normal",
        "center"
    );

    drawFittedText(
        doc,
        title.toUpperCase(),
        width / 2,
        23,
        width - 20,
        11,
        COLORS.white,
        "bold",
        "center"
    );
}

// =====================================================
// COMMON PDF FOOTER
// =====================================================

function addFooter(doc) {

    const totalPages = doc.getNumberOfPages();

    const generatedDate = new Date().toLocaleDateString(
        "en-IN",
        {
            day: "2-digit",
            month: "short",
            year: "numeric"
        }
    );

    for (let page = 1; page <= totalPages; page++) {

        doc.setPage(page);

        const width = doc.internal.pageSize.getWidth();
        const height = doc.internal.pageSize.getHeight();

        doc.setDrawColor(...COLORS.border);
        doc.setLineWidth(0.25);

        doc.line(
            10,
            height - 12,
            width - 10,
            height - 12
        );

        drawFittedText(
            doc,
            `SPL Season ${SEASON_NUMBER} | Suraiahpalli Premier League`,
            10,
            height - 6,
            120,
            8,
            COLORS.muted
        );

        drawFittedText(
            doc,
            `Generated: ${generatedDate}`,
            width / 2,
            height - 6,
            80,
            8,
            COLORS.muted,
            "normal",
            "center"
        );

        drawFittedText(
            doc,
            `Page ${page} of ${totalPages}`,
            width - 10,
            height - 6,
            40,
            8,
            COLORS.muted,
            "normal",
            "right"
        );
    }
}

// =====================================================
// SECTION TITLE
// =====================================================

function addSectionTitle(
    doc,
    title,
    y,
    color = COLORS.dark
) {

    const width = doc.internal.pageSize.getWidth();

    doc.setFillColor(...color);

    doc.roundedRect(
        10,
        y,
        width - 20,
        7,
        1.2,
        1.2,
        "F"
    );

    drawFittedText(
        doc,
        title,
        13,
        y + 4.8,
        width - 26,
        10,
        COLORS.white,
        "bold"
    );

    return y + 9;
}

// =====================================================
// STATISTIC CARDS
// =====================================================

function drawStatCards(
    doc,
    cards,
    y,
    cardHeight = 15
) {

    const width = doc.internal.pageSize.getWidth();

    const margin = 10;
    const gap = 3;

    const cardWidth =
        (
            width -
            margin * 2 -
            gap * (cards.length - 1)
        ) / cards.length;

    cards.forEach((card, index) => {

        const x =
            margin + index * (cardWidth + gap);

        doc.setFillColor(...COLORS.light);
        doc.setDrawColor(...COLORS.border);
        doc.setLineWidth(0.2);

        doc.roundedRect(
            x,
            y,
            cardWidth,
            cardHeight,
            1.5,
            1.5,
            "FD"
        );

        drawFittedText(
            doc,
            card.value,
            x + cardWidth / 2,
            y + cardHeight * 0.43,
            cardWidth - 5,
            16,
            card.color || COLORS.dark,
            "bold",
            "center"
        );

        drawFittedText(
            doc,
            card.label,
            x + cardWidth / 2,
            y + cardHeight * 0.80,
            cardWidth - 5,
            8.5,
            COLORS.muted,
            "bold",
            "center"
        );
    });

    return y + cardHeight + 3;
}

// =====================================================
// REUSABLE GRID TABLE
// Includes vertical and horizontal borders
// =====================================================

function drawGridTable(
    doc,
    headers,
    rows,
    startY,
    options = {}
) {

    const width = doc.internal.pageSize.getWidth();

    const margin = options.margin ?? 10;
    const tableWidth = width - margin * 2;

    const headerHeight = options.headerHeight ?? 7;
    const rowHeight = options.rowHeight ?? 6;

    const headerColor =
        options.headerColor || COLORS.dark;

    const fontSize = options.fontSize ?? 9;

    const weights =
        options.columnWeights ||
        headers.map(() => 1);

    const totalWeight = weights.reduce(
        (sum, weight) => sum + weight,
        0
    );

    const columnWidths = weights.map(
        weight =>
            tableWidth * weight / totalWeight
    );

    const totalHeight =
        headerHeight + rows.length * rowHeight;

    // HEADER BACKGROUND

    doc.setFillColor(...headerColor);

    doc.rect(
        margin,
        startY,
        tableWidth,
        headerHeight,
        "F"
    );

    // HEADER TEXT

    let currentX = margin;

    headers.forEach((header, index) => {

        drawFittedText(
            doc,
            header,
            currentX + columnWidths[index] / 2,
            startY + headerHeight * 0.67,
            columnWidths[index] - 4,
            9,
            COLORS.white,
            "bold",
            "center"
        );

        currentX += columnWidths[index];
    });

    // TABLE BODY

    rows.forEach((row, rowIndex) => {

        const y =
            startY +
            headerHeight +
            rowIndex * rowHeight;

        const isTotal =
            options.totalRow === true &&
            rowIndex === rows.length - 1;

        const background = isTotal
            ? [226, 232, 240]
            : rowIndex % 2 === 0
                ? COLORS.light
                : COLORS.white;

        doc.setFillColor(...background);

        doc.rect(
            margin,
            y,
            tableWidth,
            rowHeight,
            "F"
        );

        let x = margin;

        row.forEach((value, columnIndex) => {

            const alignment =
                options.alignments?.[columnIndex] ||
                "center";

            let textX;

            if (alignment === "left") {

                textX = x + 2;

            } else if (alignment === "right") {

                textX =
                    x + columnWidths[columnIndex] - 2;

            } else {

                textX =
                    x + columnWidths[columnIndex] / 2;
            }

            drawFittedText(
                doc,
                value,
                textX,
                y + rowHeight * 0.67,
                columnWidths[columnIndex] - 4,
                Math.min(fontSize, rowHeight * 1.9),
                COLORS.text,
                isTotal ? "bold" : "normal",
                alignment
            );

            x += columnWidths[columnIndex];
        });
    });

    // OUTER BORDER

    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.3);

    doc.rect(
        margin,
        startY,
        tableWidth,
        totalHeight,
        "S"
    );

    // VERTICAL SEPARATION LINES

    let lineX = margin;

    doc.setDrawColor(...COLORS.muted);
    doc.setLineWidth(0.35);

    for (
        let column = 0;
        column < columnWidths.length - 1;
        column++
    ) {

        lineX += columnWidths[column];

        doc.line(
            lineX,
            startY,
            lineX,
            startY + totalHeight
        );
    }

    // HORIZONTAL SEPARATION LINES

    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.2);

    for (let row = 0; row <= rows.length; row++) {

        const lineY =
            startY +
            headerHeight +
            row * rowHeight;

        doc.line(
            margin,
            lineY,
            margin + tableWidth,
            lineY
        );
    }

    return startY + totalHeight + 3;
}

// =====================================================
// PLAYER NAME WITH SMALL POINTS IN BRACKETS
// =====================================================

function drawPlayerName(
    doc,
    player,
    x,
    y,
    cellWidth,
    rowHeight,
    showPoints
) {

    if (!player) {
        return;
    }

    const name = String(
        player.name || "Unknown Player"
    );

    const points = showPoints
        ? ` (${formatPoints(player.points)})`
        : "";

    let nameSize = Math.min(
        11,
        rowHeight * 1.9
    );

    let pointsSize = nameSize * 0.75;

    doc.setFont("helvetica", "normal");

    doc.setFontSize(nameSize);

    let nameWidth = doc.getTextWidth(name);

    doc.setFontSize(pointsSize);

    let pointsWidth = doc.getTextWidth(points);

    const availableWidth = cellWidth - 5;

    const combinedWidth =
        nameWidth + pointsWidth;

    // Automatically reduce long names

    if (combinedWidth > availableWidth) {

        const scale =
            availableWidth / combinedWidth;

        nameSize *= scale;
        pointsSize *= scale;

        doc.setFontSize(nameSize);
        nameWidth = doc.getTextWidth(name);

        doc.setFontSize(pointsSize);
        pointsWidth = doc.getTextWidth(points);
    }

    const textX =
        x +
        (
            cellWidth -
            nameWidth -
            pointsWidth
        ) / 2;

    const baseline =
        y + rowHeight * 0.65;

    // PLAYER NAME

    doc.setFontSize(nameSize);
    doc.setTextColor(...COLORS.text);

    doc.text(
        name,
        textX,
        baseline
    );

    // POINTS IN SMALL BRACKETS

    if (showPoints) {

        doc.setFontSize(pointsSize);
        doc.setTextColor(...COLORS.muted);

        doc.text(
            points,
            textX + nameWidth,
            baseline
        );
    }
}

// =====================================================
// FOUR COLUMN PLAYER TABLE
// =====================================================

function drawPlayerGrid(
    doc,
    categories,
    startY,
    maximumHeight,
    showPoints = true
) {

    const width = doc.internal.pageSize.getWidth();

    const margin = 10;

    const tableWidth = width - margin * 2;

    const columnWidth = tableWidth / 4;

    const headerHeight = 7;

    const rowCount = Math.max(
        1,
        ...categories.map(
            category => category.players.length
        )
    );

    const rowHeight = Math.min(
        showPoints ? 8 : 7,
        (maximumHeight - headerHeight) / rowCount
    );

    const totalHeight =
        headerHeight + rowCount * rowHeight;

    // CATEGORY HEADERS

    categories.forEach((category, index) => {

        const x =
            margin + index * columnWidth;

        doc.setFillColor(...COLORS.dark);

        doc.rect(
            x,
            startY,
            columnWidth,
            headerHeight,
            "F"
        );

        drawFittedText(
            doc,
            category.label,
            x + columnWidth / 2,
            startY + 4.8,
            columnWidth - 4,
            10,
            COLORS.white,
            "bold",
            "center"
        );
    });

    // PLAYER ROWS

    for (let row = 0; row < rowCount; row++) {

        const y =
            startY +
            headerHeight +
            row * rowHeight;

        const background =
            row % 2 === 0
                ? COLORS.alternate
                : COLORS.white;

        doc.setFillColor(...background);

        doc.rect(
            margin,
            y,
            tableWidth,
            rowHeight,
            "F"
        );

        categories.forEach((category, column) => {

            const player = category.players[row];

            drawPlayerName(
                doc,
                player,
                margin + column * columnWidth,
                y,
                columnWidth,
                rowHeight,
                showPoints
            );
        });
    }

    // OUTER BORDER

    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.35);

    doc.rect(
        margin,
        startY,
        tableWidth,
        totalHeight,
        "S"
    );

    // VERTICAL COLUMN SEPARATION LINES

    doc.setDrawColor(...COLORS.muted);
    doc.setLineWidth(0.4);

    for (let column = 1; column < 4; column++) {

        const x =
            margin + column * columnWidth;

        doc.line(
            x,
            startY,
            x,
            startY + totalHeight
        );
    }

    // HORIZONTAL ROW SEPARATION LINES

    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.2);

    for (let row = 0; row <= rowCount; row++) {

        const y =
            startY +
            headerHeight +
            row * rowHeight;

        doc.line(
            margin,
            y,
            margin + tableWidth,
            y
        );
    }

    return startY + totalHeight + 3;
}

// =====================================================
// GET TEAM DETAILS
// =====================================================

function getTeamDetails(data, team) {

    const transactions = data.transactions.filter(
        transaction =>
            String(transaction.teamId) === String(team.id)
    );

    const players = transactions.map(transaction => {

        const player = data.players.find(
            p => p.id === transaction.playerId
        );

        return {
            id: transaction.playerId,

            name:
                player?.name || "Unknown Player",

            role:
                player?.role || "Unknown",

            type:
                transaction.type || "Sold",

            points:
                Number(transaction.points || 0)
        };
    });

    const retainedPlayers = players.filter(
        player => player.type === "Retained"
    );

    const soldPlayers = players.filter(
        player => player.type !== "Retained"
    );

    const directRetentions = retainedPlayers.filter(
        player => player.points === 0
    ).length;

    const paidRetentions = retainedPlayers.filter(
        player => player.points > 0
    ).length;

    const retentionSpent = retainedPlayers.reduce(
        (sum, player) =>
            sum + player.points,
        0
    );

    const auctionSpent = soldPlayers.reduce(
        (sum, player) =>
            sum + player.points,
        0
    );

    const spent =
        retentionSpent + auctionSpent;

    const remaining =
        Number(team.budget || 0) - spent;

    return {
        players,
        retainedPlayers,
        soldPlayers,
        directRetentions,
        paidRetentions,
        retentionSpent,
        auctionSpent,
        spent,
        remaining,
        squadSize: players.length
    };
}

// =====================================================
// GROUP PLAYERS BY CATEGORY
// =====================================================

function getCategoryDetails(
    players,
    sortByPoints = false
) {

    return CATEGORIES.map(category => {

        const categoryPlayers = players.filter(
            player => player.role === category.role
        );

        if (sortByPoints) {

            categoryPlayers.sort(
                (a, b) =>
                    Number(b.points || 0) -
                    Number(a.points || 0) ||
                    String(a.name).localeCompare(
                        String(b.name)
                    )
            );
        }

        return {
            ...category,

            players: categoryPlayers,

            count: categoryPlayers.length,

            retained: categoryPlayers.filter(
                player =>
                    player.type === "Retained"
            ).length,

            purchased: categoryPlayers.filter(
                player =>
                    player.type !== "Retained"
            ).length,

            points: categoryPlayers.reduce(
                (sum, player) =>
                    sum + Number(player.points || 0),
                0
            )
        };
    });
}

// =====================================================
// FIND UNRECOGNIZED CATEGORY PLAYERS
// =====================================================

function getUnknownPlayers(players) {

    return players.filter(
        player => !CATEGORIES.some(
            category =>
                category.role === player.role
        )
    );
}

// =====================================================
// REGISTERED PLAYERS PDF
// Single page with four category columns
// =====================================================

export function downloadPlayersPDF(data) {

    const doc = createDocument();

    const width = doc.internal.pageSize.getWidth();
    const height = doc.internal.pageSize.getHeight();

    addHeader(
        doc,
        "Registered Players List"
    );

    const categories = getCategoryDetails(
        data.players
    );

    // TOTAL REGISTERED PLAYERS

    drawFittedText(
        doc,
        `Total Registered Players: ${data.players.length}`,
        width / 2,
        35,
        width - 20,
        15,
        COLORS.dark,
        "bold",
        "center"
    );

    // INDIVIDUAL CATEGORY COUNTS

    drawStatCards(
        doc,
        categories.map(category => ({
            label: category.label,
            value: category.count,
            color: category.color
        })),
        39,
        14
    );

    let tableStartY = 57;

    // UNRECOGNIZED CATEGORY WARNING

    const unknownPlayers = getUnknownPlayers(
        data.players
    );

    if (unknownPlayers.length > 0) {

        drawFittedText(
            doc,
            `${unknownPlayers.length} players have unrecognized categories and are not included in the table.`,
            10,
            57,
            width - 20,
            8,
            COLORS.red
        );

        tableStartY = 61;
    }

    // SINGLE PAGE FOUR COLUMN TABLE

    drawPlayerGrid(
        doc,
        categories,
        tableStartY,
        height - 22 - tableStartY,
        false
    );

    addFooter(doc);

    doc.save(
        `SPL${SEASON_NUMBER}_Registered_Players.pdf`
    );
}

// =====================================================
// SHARED INDIVIDUAL TEAM PAGE
// Used in both team reports
// =====================================================

function drawTeamPage(doc, data, team) {

    const width = doc.internal.pageSize.getWidth();
    const height = doc.internal.pageSize.getHeight();

    const details = getTeamDetails(
        data,
        team
    );

    const categories = getCategoryDetails(
        details.players,
        true
    );

    const unknownPlayers = getUnknownPlayers(
        details.players
    );

    const teamColor = hexToRgb(
        team.color
    );

    // HEADER

    addHeader(
        doc,
        "Official Team Squad Report"
    );

    // TEAM NAME BANNER

    doc.setFillColor(...teamColor);

    doc.roundedRect(
        10,
        33,
        width - 20,
        11,
        1.5,
        1.5,
        "F"
    );

    drawFittedText(
        doc,
        team.name.toUpperCase(),
        width / 2,
        40.5,
        width - 30,
        18,
        COLORS.white,
        "bold",
        "center"
    );

    // TEAM STATISTICS

    let y = drawStatCards(
        doc,
        [
            {
                label: "SQUAD SIZE",
                value: details.squadSize,
                color: COLORS.blue
            },
            {
                label: "INITIAL BUDGET",
                value: formatPoints(team.budget),
                color: COLORS.dark
            },
            {
                label: "POINTS SPENT",
                value: formatPoints(details.spent),
                color: COLORS.red
            },
            {
                label: "REMAINING POINTS",
                value: formatPoints(details.remaining),
                color: COLORS.green
            }
        ],
        47,
        15
    );

    // RETENTION SUMMARY

    drawFittedText(
        doc,
        `Auction Purchased: ${details.soldPlayers.length}` +
        `   |   Retained: ${details.retainedPlayers.length}` +
        `   |   Direct Retention: ${details.directRetentions}` +
        `   |   Paid Retention: ${details.paidRetentions}`,
        width / 2,
        y + 2,
        width - 20,
        9,
        COLORS.text,
        "bold",
        "center"
    );

    y += 6;

    // UNKNOWN CATEGORY WARNING

    if (unknownPlayers.length > 0) {

        const unknownNames = unknownPlayers.map(
            player =>
                `${player.name} (${formatPoints(player.points)})`
        ).join(", ");

        drawFittedText(
            doc,
            `Unrecognized categories: ${unknownNames}`,
            10,
            y + 2,
            width - 20,
            8,
            COLORS.red
        );

        y += 5;
    }

    // FINAL SQUAD TITLE

    y = addSectionTitle(
        doc,
        "FINAL TEAM SQUAD",
        y,
        teamColor
    );

    // RESERVE SPACE FOR COMPOSITION

    const compositionHeight =
        unknownPlayers.length > 0 ? 59 : 53;

    const maximumGridHeight =
        height -
        16 -
        compositionHeight -
        y;

    // FOUR COLUMN SQUAD TABLE

    y = drawPlayerGrid(
        doc,
        categories,
        y,
        maximumGridHeight,
        true
    );

    // TOTAL SQUAD COMPOSITION

    y = addSectionTitle(
        doc,
        "TOTAL SQUAD COMPOSITION",
        y,
        teamColor
    );

    const compositionRows = categories.map(
        category => [
            category.name,
            category.retained,
            category.purchased,
            category.count,
            formatPoints(category.points)
        ]
    );

    // INCLUDE UNKNOWN CATEGORIES IN TOTALS

    if (unknownPlayers.length > 0) {

        compositionRows.push([
            "Other",

            unknownPlayers.filter(
                player =>
                    player.type === "Retained"
            ).length,

            unknownPlayers.filter(
                player =>
                    player.type !== "Retained"
            ).length,

            unknownPlayers.length,

            formatPoints(
                unknownPlayers.reduce(
                    (sum, player) =>
                        sum + Number(player.points || 0),
                    0
                )
            )
        ]);
    }

    // TOTAL ROW

    compositionRows.push([
        "TOTAL",

        details.retainedPlayers.length,

        details.soldPlayers.length,

        details.squadSize,

        formatPoints(details.spent)
    ]);

    drawGridTable(
        doc,
        [
            "CATEGORY",
            "RETAINED",
            "PURCHASED",
            "TOTAL PLAYERS",
            "POINTS SPENT"
        ],
        compositionRows,
        y,
        {
            headerColor: COLORS.dark,

            headerHeight: 6,

            rowHeight: 5.5,

            fontSize: 9,

            totalRow: true,

            columnWeights: [
                1.5,
                1,
                1,
                1,
                1.2
            ],

            alignments: [
                "left",
                "center",
                "center",
                "center",
                "center"
            ]
        }
    );
}

// =====================================================
// GET ALL AUCTION BIDS
// Excludes direct and paid retentions
// =====================================================

function getAuctionBids(data) {

    return data.transactions

        .filter(
            transaction =>
                transaction.type !== "Retained"
        )

        .map(transaction => {

            const player = data.players.find(
                p => p.id === transaction.playerId
            );

            const team = data.teams.find(
                t =>
                    String(t.id) ===
                    String(transaction.teamId)
            );

            return {
                playerName:
                    player?.name || "Unknown Player",

                role:
                    player?.role || "Unknown",

                teamName:
                    team?.name || "Unknown Team",

                points:
                    Number(transaction.points || 0)
            };
        })

        .sort(
            (a, b) => b.points - a.points
        );
}

// =====================================================
// HIGHEST BID INCLUDING TIED PLAYERS
// =====================================================

function getHighestBids(bids) {

    if (bids.length === 0) {
        return [];
    }

    const highestPoints = Math.max(
        ...bids.map(bid => bid.points)
    );

    return bids.filter(
        bid => bid.points === highestPoints
    );
}

// =====================================================
// LEAGUE AUCTION SUMMARY
// Dedicated first page
// =====================================================

function drawLeagueSummary(doc, data) {

    const width = doc.internal.pageSize.getWidth();

    addHeader(
        doc,
        "League Auction Summary"
    );

    // SOLD TRANSACTIONS

    const soldTransactions = data.transactions.filter(
        transaction =>
            transaction.type !== "Retained"
    );

    // RETAINED TRANSACTIONS

    const retainedTransactions = data.transactions.filter(
        transaction =>
            transaction.type === "Retained"
    );

    // TOTAL BUDGET

    const totalBudget = data.teams.reduce(
        (sum, team) =>
            sum + Number(team.budget || 0),
        0
    );

    // AUCTION SPENT

    const auctionSpent = soldTransactions.reduce(
        (sum, transaction) =>
            sum + Number(transaction.points || 0),
        0
    );

    // RETENTION SPENT

    const retentionSpent = retainedTransactions.reduce(
        (sum, transaction) =>
            sum + Number(transaction.points || 0),
        0
    );

    const totalSpent =
        auctionSpent + retentionSpent;

    const totalRemaining =
        totalBudget - totalSpent;

    // UNSOLD PLAYERS

    const unsoldCount = data.players.filter(
        player => player.status === "Unsold"
    ).length;

    // AVAILABLE PLAYERS

    const availableCount = data.players.filter(
        player => player.status === "Available"
    ).length;

    // DIRECT RETENTIONS

    const directRetentions = retainedTransactions.filter(
        transaction =>
            Number(transaction.points) === 0
    ).length;

    // PAID RETENTIONS

    const paidRetentions = retainedTransactions.filter(
        transaction =>
            Number(transaction.points) > 0
    ).length;

    // LEAGUE STATISTICS

    let y = drawStatCards(
        doc,
        [
            {
                label: "TOTAL TEAMS",
                value: data.teams.length
            },
            {
                label: "REGISTERED",
                value: data.players.length,
                color: COLORS.blue
            },
            {
                label: "PURCHASED",
                value: soldTransactions.length,
                color: COLORS.green
            },
            {
                label: "RETAINED",
                value: retainedTransactions.length,
                color: COLORS.purple
            },
            {
                label: "ALLOCATED",
                value: data.transactions.length,
                color: COLORS.green
            },
            {
                label: "UNSOLD",
                value: unsoldCount,
                color: COLORS.red
            }
        ],
        33,
        15
    );

    // RETENTION DETAILS

    drawFittedText(
        doc,
        `Direct Retentions: ${directRetentions}` +
        `   |   Paid Retentions: ${paidRetentions}` +
        `   |   Available Players: ${availableCount}`,
        width / 2,
        y + 1.5,
        width - 20,
        8.5,
        COLORS.text,
        "normal",
        "center"
    );

    y += 5;

    // =================================================
    // LEAGUE FINANCIAL SUMMARY
    // =================================================

    y = addSectionTitle(
        doc,
        "LEAGUE FINANCIAL SUMMARY",
        y
    );

    y = drawGridTable(
        doc,
        [
            "TOTAL BUDGET",
            "AUCTION SPENT",
            "RETENTION SPENT",
            "TOTAL SPENT",
            "REMAINING"
        ],
        [
            [
                formatPoints(totalBudget),

                formatPoints(auctionSpent),

                formatPoints(retentionSpent),

                formatPoints(totalSpent),

                formatPoints(totalRemaining)
            ]
        ],
        y,
        {
            headerHeight: 6,
            rowHeight: 7,
            fontSize: 11,
            totalRow: true
        }
    );

    // =================================================
    // TEAM-WISE AUCTION SUMMARY
    // =================================================

    y = addSectionTitle(
        doc,
        "TEAM-WISE AUCTION SUMMARY",
        y,
        COLORS.blue
    );

    const teamRows = data.teams.map(team => {

        const details = getTeamDetails(
            data,
            team
        );

        return [
            team.name,

            details.retainedPlayers.length,

            details.soldPlayers.length,

            details.squadSize,

            formatPoints(team.budget),

            formatPoints(details.spent),

            formatPoints(details.remaining)
        ];
    });

    // LEAGUE TOTAL ROW

    teamRows.push([
        "TOTAL",

        retainedTransactions.length,

        soldTransactions.length,

        data.transactions.length,

        formatPoints(totalBudget),

        formatPoints(totalSpent),

        formatPoints(totalRemaining)
    ]);

    y = drawGridTable(
        doc,
        [
            "TEAM",
            "RETAINED",
            "PURCHASED",
            "SQUAD",
            "BUDGET",
            "SPENT",
            "REMAINING"
        ],
        teamRows,
        y,
        {
            headerHeight: 6,

            rowHeight: Math.min(
                5.5,
                27.5 / teamRows.length
            ),

            fontSize: 9,

            totalRow: true,

            columnWeights: [
                1.8,
                1,
                1,
                0.8,
                1,
                1,
                1.2
            ],

            alignments: [
                "left",
                "center",
                "center",
                "center",
                "center",
                "center",
                "center"
            ]
        }
    );

    // =================================================
    // HIGHEST OVERALL AUCTION BID
    // =================================================

    const auctionBids = getAuctionBids(
        data
    );

    const highestOverall = getHighestBids(
        auctionBids
    );

    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(...COLORS.orange);
    doc.setLineWidth(0.3);

    doc.roundedRect(
        10,
        y,
        width - 20,
        15,
        1.5,
        1.5,
        "FD"
    );

    drawFittedText(
        doc,
        "HIGHEST BID OF THE AUCTION",
        width / 2,
        y + 4,
        width - 30,
        10,
        [146, 64, 14],
        "bold",
        "center"
    );

    if (highestOverall.length > 0) {

        const highestNames = highestOverall.map(
            bid =>
                `${bid.playerName} - ${bid.role} - ${bid.teamName}`
        ).join(" | ");

        // HIGHEST POINTS

        drawFittedText(
            doc,
            `${formatPoints(highestOverall[0].points)} POINTS`,
            width / 2,
            y + 9.5,
            width - 30,
            14,
            [146, 64, 14],
            "bold",
            "center"
        );

        // PLAYER NAME, CATEGORY AND TEAM

        drawFittedText(
            doc,
            highestNames,
            width / 2,
            y + 13,
            width - 30,
            9,
            COLORS.text,
            "normal",
            "center"
        );

    } else {

        drawFittedText(
            doc,
            "No auction purchases",
            width / 2,
            y + 11,
            width - 30,
            10,
            COLORS.muted,
            "normal",
            "center"
        );
    }

    y += 18;

    // =================================================
    // HIGHEST BIDS BY CATEGORY
    // =================================================

    y = addSectionTitle(
        doc,
        "HIGHEST BIDS BY CATEGORY",
        y,
        COLORS.dark
    );

    const highestCategoryRows = CATEGORIES.map(
        category => {

            const categoryBids = auctionBids.filter(
                bid =>
                    bid.role === category.role
            );

            const highestBids = getHighestBids(
                categoryBids
            );

            // NO SOLD PLAYERS IN CATEGORY

            if (highestBids.length === 0) {

                return [
                    category.role,
                    "N/A",
                    "N/A",
                    "-"
                ];
            }

            // HIGHEST BID INCLUDING TIES

            return [
                category.role,

                highestBids.map(
                    bid => bid.playerName
                ).join(" / "),

                highestBids.map(
                    bid => bid.teamName
                ).join(" / "),

                formatPoints(
                    highestBids[0].points
                )
            ];
        }
    );

    drawGridTable(
        doc,
        [
            "CATEGORY",
            "PLAYER NAME",
            "TEAM",
            "HIGHEST BID"
        ],
        highestCategoryRows,
        y,
        {
            headerHeight: 6,

            rowHeight: 5.5,

            fontSize: 9,

            columnWeights: [
                1,
                2,
                1.8,
                1
            ],

            alignments: [
                "left",
                "left",
                "left",
                "center"
            ]
        }
    );
}

// =====================================================
// DOWNLOAD INDIVIDUAL TEAM PDF
// Exactly one dedicated team page
// =====================================================

export function downloadTeamPDF(data, teamId) {

    const team = data.teams.find(
        t =>
            String(t.id) === String(teamId)
    );

    if (!team) {

        throw new Error(
            "Team not found"
        );
    }

    const doc = createDocument();

    // SAME TEAM PAGE USED IN COMBINED REPORT

    drawTeamPage(
        doc,
        data,
        team
    );

    addFooter(doc);

    const safeName = team.name
        .trim()
        .replace(
            /[^a-zA-Z0-9_-]+/g,
            "_"
        );

    doc.save(
        `SPL${SEASON_NUMBER}_${safeName || team.id}_Squad.pdf`
    );
}

// =====================================================
// DOWNLOAD ALL TEAMS PDF
//
// PAGE 1 - LEAGUE AUCTION SUMMARY
// PAGE 2 - TEAM 1
// PAGE 3 - TEAM 2
// PAGE 4 - TEAM 3
// PAGE 5 - TEAM 4
// =====================================================

export function downloadAllTeamsPDF(data) {

    const doc = createDocument();

    // PAGE 1 - LEAGUE SUMMARY

    drawLeagueSummary(
        doc,
        data
    );

    // DEDICATED PAGE FOR EACH TEAM

    data.teams.forEach(team => {

        doc.addPage(
            "a4",
            "landscape"
        );

        drawTeamPage(
            doc,
            data,
            team
        );
    });

    // ADD PAGE NUMBERS

    addFooter(doc);

    // DOWNLOAD FINAL REPORT

    doc.save(
        `SPL${SEASON_NUMBER}_All_Teams_Squads.pdf`
    );
}