
const API_URL = "/api/readings";

async function loadDashboard() {
    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Unable to load readings");
        }

        const readings = await response.json();

        updateStatistics(readings);
        updateLatestReading(readings);
        updateHistory(readings);
        drawChart(readings.slice(0, 10).reverse());

    } catch (error) {
        console.error(error);
        document.getElementById("historyTable").textContent =
            "Unable to load readings. Check the server.";
    }
}


// Update dashboard statistics

function updateStatistics(readings) {

    const safe = readings.filter(r => r.status === "Safe").length;
    const unsafe = readings.filter(r => r.status === "Unsafe").length;

    document.getElementById("totalReadings").textContent =
        readings.length;

    document.getElementById("safeReadings").textContent = safe;

    document.getElementById("unsafeReadings").textContent = unsafe;

    document.getElementById("overallStatus").textContent =
        readings.length ? readings[0].status : "--";
}


// Update latest water readings

function updateLatestReading(readings) {

    if (readings.length === 0) {
        document.getElementById("latestPh").textContent = "--";
        document.getElementById("latestTurbidity").textContent = "--";
        document.getElementById("latestStatus").textContent =
            "No readings yet";
        return;
    }

    const latest = readings[0];

    document.getElementById("latestPh").textContent = latest.ph;

    document.getElementById("latestTurbidity").textContent =
        latest.turbidity + " NTU";

    const status = document.getElementById("latestStatus");

    status.textContent = latest.status;
    status.className = latest.status === "Unsafe" ? "unsafe" : "";
}


// Display historical records

function updateHistory(readings) {

    const table = document.getElementById("historyTable");

    table.replaceChildren();

    if (readings.length === 0) {
        const row = table.insertRow();
        const cell = row.insertCell();

        cell.colSpan = 5;
        cell.textContent = "No readings available.";

        return;
    }

    readings.forEach(reading => {

        const row = table.insertRow();

        [
            reading.id,
            reading.ph,
            reading.turbidity + " NTU",
            reading.status,
            reading.timestamp
        ].forEach((value, index) => {

            const cell = row.insertCell();

            if (index === 3) {
                const badge = document.createElement("span");

                badge.className =
                    reading.status === "Safe"
                        ? "safe-badge"
                        : "unsafe-badge";

                badge.textContent = reading.status;
                cell.appendChild(badge);

            } else {
                cell.textContent = value;
            }

        });

    });
}


// Draw water quality trend chart

function drawChart(readings) {

    const canvas = document.getElementById("trendChart");
    const ctx = canvas.getContext("2d");

    const width = canvas.clientWidth;
    const height = 260;

    const ratio = window.devicePixelRatio || 1;

    canvas.width = width * ratio;
    canvas.height = height * ratio;

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const left = 45;
    const right = 15;
    const top = 20;
    const bottom = 35;

    const chartWidth = width - left - right;
    const chartHeight = height - top - bottom;

    // Chart grid

    ctx.strokeStyle = "#e8eef4";
    ctx.lineWidth = 1;

    for (let i = 0; i <= 4; i++) {

        const y = top + i * chartHeight / 4;

        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(width - right, y);
        ctx.stroke();

        ctx.fillStyle = "#75869a";
        ctx.font = "11px Arial";
        ctx.fillText(String(10 - i * 2.5), 5, y + 4);
    }

    if (readings.length === 0) {
        ctx.fillStyle = "#75869a";
        ctx.fillText(
            "No readings available yet",
            left + 10,
            height / 2
        );
        return;
    }

    // pH line: scale 0–10

    function drawLine(values, color, maxValue) {

        if (values.length === 0) return;

        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;

        values.forEach((value, index) => {

            const x = readings.length === 1
                ? left + chartWidth / 2
                : left + index * chartWidth / (readings.length - 1);

            const y = top + chartHeight -
                (value / maxValue) * chartHeight;

            if (index === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }

        });

        ctx.stroke();
    }

    // Both measurements use the same visual scale (0–10).
    // Their units are different, so compare values separately.

    drawLine(readings.map(r => r.ph), "#168dc1", 10);
    drawLine(readings.map(r => r.turbidity), "#e59a35", 10);

    // X-axis labels

    readings.forEach((reading, index) => {

        const x = readings.length === 1
            ? left + chartWidth / 2
            : left + index * chartWidth / (readings.length - 1);

        ctx.fillStyle = "#75869a";
        ctx.font = "10px Arial";
        ctx.textAlign = "center";

        ctx.fillText(
            "R" + reading.id,
            x,
            height - 10
        );
    });

    // Legend

    ctx.textAlign = "left";
    ctx.font = "11px Arial";

    ctx.fillStyle = "#168dc1";
    ctx.fillText("● pH", left, 12);

    ctx.fillStyle = "#e59a35";
    ctx.fillText("● Turbidity", left + 65, 12);
}


// Submit a new water reading

document.getElementById("readingForm").addEventListener(
    "submit",
    async function(event) {

        event.preventDefault();

        const ph = Number(document.getElementById("ph").value);
        const turbidity = Number(
            document.getElementById("turbidity").value
        );

        const message = document.getElementById("formMessage");
        const button = document.getElementById("submitButton");

        message.textContent = "";

        if (!Number.isFinite(ph) || !Number.isFinite(turbidity) ||
            ph < 0 || ph > 14 ||
            turbidity < 0 || turbidity > 1000) {

            message.textContent = "Enter valid water quality values.";
            message.className = "message-error";
            return;
        }

        button.disabled = true;
        button.textContent = "Submitting...";

        try {

            const response = await fetch(API_URL, {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    ph: ph,
                    turbidity: turbidity
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || "Submission failed");
            }

            message.textContent =
                "Reading submitted successfully! Status: " +
                result.status;

            message.className = "message-success";

            document.getElementById("readingForm").reset();

            await loadDashboard();

        } catch (error) {

            message.textContent = error.message;
            message.className = "message-error";

        } finally {

            button.disabled = false;
            button.textContent = "Submit Reading";

        }

    }
);


// Load dashboard when the page opens

document.addEventListener("DOMContentLoaded", loadDashboard);


// Redraw chart when the window is resized

window.addEventListener("resize", loadDashboard);
