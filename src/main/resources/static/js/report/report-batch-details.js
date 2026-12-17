// Example: /js/report/report-batch-details.js
window.ReportBatchDetails = (() => {
    async function mount(vp) {
        vp.innerHTML = `<div class="cmart-panel"><h2>Batch Details Report</h2><div id="t"></div><div id="io"></div></div>`;
        const io = window.CmartReportUI.createIoBox(vp.querySelector("#io"));
        const res = await io.send("/api/batches", "GET");
        const rows = Array.isArray(res.data) ? res.data : [];
        vp.querySelector("#t").innerHTML = window.CmartReportUI.buildTable(rows);
    }
    return { mount };
})();