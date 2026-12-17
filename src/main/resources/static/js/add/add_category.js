// Example: /js/add/add-category.js
window.AddCategory = (() => {
    function mount(vp) {
        vp.innerHTML = `
            <div class="cmart-panel">
                <h2>Add Category</h2>
                <form id="f" class="cmart-form-row">
                    <input id="catName" type="text" placeholder="Category Name" required>
                    <button type="submit" class="btn-blue">Save</button>
                </form>
                <div id="io"></div>
            </div>
        `;
        const io = window.CmartReportUI.createIoBox(vp.querySelector("#io"));
        vp.querySelector("#f").addEventListener("submit", async (e) => {
            e.preventDefault();
            await io.send("/api/categories", "POST", { categoryName: vp.querySelector("#catName").value.trim() });
        });
    }
    return { mount };
})();