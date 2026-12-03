(() => {
    const storageKey = "hara-daily-update-report-tables";
    const downloadButton = document.getElementById("download-pdf");

    if (!downloadButton) {
        return;
    }

    const tables = Array.from(document.querySelectorAll(".report-table"));
    const initialRowCounts = new Map(tables.map((table) => [table.id, table.tBodies[0].rows.length]));

    function getRowTemplate(table) {
        return document.getElementById(table.id.replace(/-table$/, "-row"));
    }

    function appendTableRow(table, focus = false) {
        const template = getRowTemplate(table);
        const body = table.tBodies[0];

        if (!template || !body || !template.content.firstElementChild) {
            throw new Error(`Unable to add a row to table "${table.id}".`);
        }

        const row = template.content.firstElementChild.cloneNode(true);
        body.append(row);

        if (focus) {
            row.querySelector("input, select, textarea")?.focus();
        }
    }

    function saveTableData() {
        const savedTables = Object.fromEntries(
            tables.map((table) => [
                table.id,
                Array.from(table.tBodies[0].rows, (row) =>
                    Array.from(row.cells, (cell) => {
                        const field = cell.querySelector("input, select, textarea");
                        return field ? field.value : null;
                    })
                ),
            ])
        );

        window.localStorage.setItem(
            storageKey,
            JSON.stringify({ version: 1, tables: savedTables })
        );
    }

    function restoreTableData() {
        const storedData = window.localStorage.getItem(storageKey);

        if (!storedData) {
            return;
        }

        const savedData = JSON.parse(storedData);
        if (savedData?.version !== 1 || !savedData.tables || typeof savedData.tables !== "object") {
            throw new Error("Saved form data has an unsupported format.");
        }

        tables.forEach((table) => {
            const rows = savedData.tables[table.id];
            if (rows === undefined) {
                return;
            }

            const minimumRows = initialRowCounts.get(table.id);
            if (
                !Array.isArray(rows) ||
                rows.length < minimumRows ||
                rows.some((row) =>
                    !Array.isArray(row) ||
                    row.length !== table.tHead.rows[0].cells.length ||
                    row.some((value) => value !== null && typeof value !== "string")
                )
            ) {
                throw new Error(`Saved data for table "${table.id}" is invalid.`);
            }

            while (table.tBodies[0].rows.length < rows.length) {
                appendTableRow(table);
            }

            while (table.tBodies[0].rows.length > rows.length) {
                table.tBodies[0].deleteRow(-1);
            }

            rows.forEach((savedRow, rowIndex) => {
                Array.from(table.tBodies[0].rows[rowIndex].cells).forEach((cell, cellIndex) => {
                    const field = cell.querySelector("input, select, textarea");
                    if (field && savedRow[cellIndex] !== null) {
                        field.value = savedRow[cellIndex];
                    }
                });
            });
        });
    }

    try {
        restoreTableData();
    } catch (error) {
        console.error("Unable to load saved daily update report data.", error);
        window.alert(`Unable to load saved form data: ${error.message}`);
    }

    document.querySelectorAll("[data-add-row]").forEach((button) => {
        button.addEventListener("click", () => {
            const table = document.getElementById(button.dataset.target);

            if (!table) {
                throw new Error(`Unable to add a row to table "${button.dataset.target}".`);
            }

            appendTableRow(table, true);
        });
    });

    downloadButton.addEventListener("click", async () => {
        const JsPDF = window.jspdf?.jsPDF;
        if (!JsPDF) {
            window.alert("The PDF library could not be loaded. Check your internet connection and try again.");
            return;
        }

        try {
            saveTableData();
            const pdf = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            const margin = 14;
            const timestamp = new Date().toLocaleString();

            pdf.setFont("helvetica", "bold");
            pdf.setFontSize(18);
            pdf.setTextColor(18, 59, 80);
            pdf.text("HARA ENGINEERING SOLUTIONS", margin, 16);
            pdf.setFontSize(12);
            pdf.text("Daily Update Status Report", margin, 23);
            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(9);
            pdf.setTextColor(82, 104, 115);
            pdf.text(`Generated: ${timestamp}`, margin, 29);

            let cursorY = 37;
            const tables = Array.from(document.querySelectorAll(".report-table"));

            tables.forEach((table) => {
                const title = table.closest(".form-section")?.querySelector("h2")?.textContent.trim();
                const headers = Array.from(table.tHead.rows[0].cells, (cell) => cell.textContent.trim());
                const rows = Array.from(table.tBodies[0].rows, (row) =>
                    Array.from(row.cells, (cell) => {
                        const field = cell.querySelector("input, select, textarea");
                        return field ? field.value : cell.textContent.trim();
                    })
                );

                if (!title || headers.length === 0) {
                    throw new Error(`The table "${table.id}" is missing a title or column headers.`);
                }

                if (cursorY > pageHeight - 22) {
                    pdf.addPage();
                    cursorY = margin;
                }

                pdf.setFont("helvetica", "bold");
                pdf.setFontSize(11);
                pdf.setTextColor(18, 59, 80);
                pdf.text(title, margin, cursorY);

                pdf.autoTable({
                    head: [headers],
                    body: rows,
                    startY: cursorY + 3,
                    margin: { left: margin, right: margin, bottom: 14 },
                    theme: "grid",
                    styles: {
                        font: "helvetica",
                        fontSize: 8,
                        cellPadding: 2,
                        overflow: "linebreak",
                        lineColor: [205, 216, 220],
                        textColor: [23, 43, 58],
                    },
                    headStyles: {
                        fillColor: [18, 107, 112],
                        textColor: [255, 255, 255],
                        fontStyle: "bold",
                    },
                    alternateRowStyles: { fillColor: [232, 244, 243] },
                    didDrawPage: ({ pageNumber }) => {
                        pdf.setFont("helvetica", "normal");
                        pdf.setFontSize(8);
                        pdf.setTextColor(82, 104, 115);
                        pdf.text(
                            `HARA Engineering Solutions  |  Page ${pageNumber}`,
                            pageWidth - margin,
                            pageHeight - 7,
                            { align: "right" }
                        );
                    },
                });

                cursorY = pdf.lastAutoTable.finalY + 9;
            });
            const pdfBase64 = pdf.output("datauristring").split(",")[1];
            const Webappurl = "https://script.google.com/macros/s/AKfycbyc7-umzRZ0OJ-0Eu9LgDP9PvKJ-QQZq5ERnPbbQbXZtbR8pnoh2jBxtKV0AA3pis9V/exec"
            await fetch(Webappurl, {
                method: "POST",
                mode: "no-cors",
                headers: {
                "Content-Type": "text/plain"
                },
                body: JSON.stringify({
                to_email: "sivaganesh1803@gmail.com",
                pdfBase64: pdfBase64
                })
            });

            alert("Request sent! Check the receiver's inbox (and Spam folder).");
        } catch (error) {
            console.error("Unable to save or send the daily update report.", error);
            window.alert(`Unable to save or send the PDF: ${error.message}`);
        }
    });
})();
