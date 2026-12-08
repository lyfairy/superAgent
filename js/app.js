// ============================================
// LLM Leaderboard - Application Logic
// ============================================

(function () {
  "use strict";

  // ---- State ----
  let state = {
    searchQuery: "",
    accessFilter: "all", // "all" | "domestic" | "international"
    openSourceFilter: "all", // "all" | "open" | "closed"
    sortBy: "overallScore",
    sortDir: "desc",
    currentPage: 1,
    pageSize: 50,
    theme: "dark", // "dark" | "light"
  };

  // ---- DOM References ----
  const elements = {};

  function initElements() {
    elements.searchInput = document.getElementById("search-input");
    elements.filterAll = document.getElementById("filter-all");
    elements.filterDomestic = document.getElementById("filter-domestic");
    elements.filterInternational = document.getElementById("filter-international");
    elements.filterOpen = document.getElementById("filter-open");
    elements.filterClosed = document.getElementById("filter-closed");
    elements.tableBody = document.getElementById("table-body");
    elements.statsTotal = document.getElementById("stats-total");
    elements.statsDomestic = document.getElementById("stats-domestic");
    elements.statsInternational = document.getElementById("stats-international");
    elements.statsOpenSource = document.getElementById("stats-open-source");
    elements.emptyState = document.getElementById("empty-state");
    elements.sortSelect = document.getElementById("sort-select");
    elements.resultCount = document.getElementById("result-count");
    elements.themeToggle = document.getElementById("theme-toggle");
  }

  // ---- Filtering & Sorting ----
  function getFilteredModels() {
    let models = [...MODELS];

    // Search filter
    if (state.searchQuery) {
      const q = state.searchQuery.toLowerCase();
      models = models.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.provider.toLowerCase().includes(q)
      );
    }

    // Access filter
    if (state.accessFilter !== "all") {
      models = models.filter((m) => m.access === state.accessFilter);
    }

    // Open source filter
    if (state.openSourceFilter === "open") {
      models = models.filter((m) => m.openSource);
    } else if (state.openSourceFilter === "closed") {
      models = models.filter((m) => !m.openSource);
    }

    // Sort
    models.sort((a, b) => {
      let aVal = a[state.sortBy];
      let bVal = b[state.sortBy];

      if (typeof aVal === "string") {
        aVal = aVal.toLowerCase();
        bVal = bVal.toLowerCase();
      }

      if (state.sortDir === "asc") {
        return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
      } else {
        return aVal < bVal ? 1 : aVal > bVal ? -1 : 0;
      }
    });

    return models;
  }

  // ---- Rendering ----
  function formatNumber(num) {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + "M";
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(0) + "K";
    }
    return num.toString();
  }

  function formatPrice(price, currency) {
    if (price === 0) return "免费";
    const symbol = currency === "CNY" ? "¥" : "$";
    return `${symbol}${price.toFixed(2)}`;
  }

  function getScoreClass(score) {
    if (score >= 90) return "score-high";
    if (score >= 80) return "score-mid";
    return "score-low";
  }

  function getScoreBarColor(score) {
    if (score >= 90) return "var(--green)";
    if (score >= 80) return "var(--blue)";
    if (score >= 70) return "var(--orange)";
    return "var(--red)";
  }

  function getRankDisplay(rank) {
    if (rank === 1) return '<span class="rank-medal">🥇</span>';
    if (rank === 2) return '<span class="rank-medal">🥈</span>';
    if (rank === 3) return '<span class="rank-medal">🥉</span>';
    return rank;
  }

  function getRankClass(rank) {
    if (rank <= 3) return `rank-${rank}`;
    return "rank-default";
  }

  function renderTable(models) {
    if (models.length === 0) {
      elements.tableBody.innerHTML = "";
      elements.emptyState.style.display = "block";
      elements.resultCount.textContent = "无结果";
      return;
    }

    elements.emptyState.style.display = "none";
    elements.resultCount.textContent = `${models.length} 个模型`;

    // Calculate min/max for each score type to scale bars proportionally
    const scoreRanges = {
      overallScore: { min: Infinity, max: -Infinity },
      reasoningScore: { min: Infinity, max: -Infinity },
      codingScore: { min: Infinity, max: -Infinity },
      mathScore: { min: Infinity, max: -Infinity },
    };

    models.forEach((model) => {
      Object.keys(scoreRanges).forEach((key) => {
        scoreRanges[key].min = Math.min(scoreRanges[key].min, model[key]);
        scoreRanges[key].max = Math.max(scoreRanges[key].max, model[key]);
      });
    });

    // Helper to calculate bar width based on actual data range
    function getBarWidth(score, range) {
      if (range.max === range.min) return 100;
      return Math.max(5, ((score - range.min) / (range.max - range.min)) * 100);
    }

    const html = models
      .map((model, index) => {
        const rank = index + 1;
        const scoreClass = getScoreClass(model.overallScore);
        const barColor = getScoreBarColor(model.overallScore);
        const barWidth = getBarWidth(model.overallScore, scoreRanges.overallScore);

        const priceDisplay =
          model.inputPrice === 0 && model.outputPrice === 0
            ? `<span class="price-free">免费</span>`
            : `<span class="price-input">${formatPrice(model.inputPrice, model.currency)}</span>
               <span class="price-separator">/</span>
               <span class="price-output">${formatPrice(model.outputPrice, model.currency)}</span>`;

        const badges = [];
        if (model.openSource) {
          badges.push('<span class="model-badge badge-open">开源</span>');
        }
        if (model.access === "domestic") {
          badges.push('<span class="model-badge badge-domestic">国内</span>');
        }

        // Generate score bars for all score columns
        const reasoningBarWidth = getBarWidth(model.reasoningScore, scoreRanges.reasoningScore);
        const codingBarWidth = getBarWidth(model.codingScore, scoreRanges.codingScore);
        const mathBarWidth = getBarWidth(model.mathScore, scoreRanges.mathScore);

        return `
          <tr style="animation-delay: ${index * 0.02}s">
            <td class="rank-cell ${getRankClass(rank)}">
              ${getRankDisplay(rank)}
            </td>
            <td>
              <div class="model-cell">
                <div class="model-icon" style="background: ${model.providerColor}">
                  ${model.providerIcon}
                </div>
                <div class="model-info">
                  <span class="model-name">${model.name}</span>
                  <span class="model-provider">${model.provider}</span>
                </div>
                <div class="model-badges">
                  ${badges.join("")}
                </div>
              </div>
            </td>
            <td class="score-cell">
              <div class="score-bar">
                <span class="${scoreClass}">${model.overallScore.toFixed(1)}</span>
                <div class="score-bar-track">
                  <div class="score-bar-fill" style="width: ${barWidth}%; background: ${barColor}"></div>
                </div>
              </div>
            </td>
            <td class="score-cell">
              <div class="score-bar">
                <span class="${getScoreClass(model.reasoningScore)}">${model.reasoningScore.toFixed(1)}</span>
                <div class="score-bar-track">
                  <div class="score-bar-fill" style="width: ${reasoningBarWidth}%; background: ${getScoreBarColor(model.reasoningScore)}"></div>
                </div>
              </div>
            </td>
            <td class="score-cell">
              <div class="score-bar">
                <span class="${getScoreClass(model.codingScore)}">${model.codingScore.toFixed(1)}</span>
                <div class="score-bar-track">
                  <div class="score-bar-fill" style="width: ${codingBarWidth}%; background: ${getScoreBarColor(model.codingScore)}"></div>
                </div>
              </div>
            </td>
            <td class="score-cell">
              <div class="score-bar">
                <span class="${getScoreClass(model.mathScore)}">${model.mathScore.toFixed(1)}</span>
                <div class="score-bar-track">
                  <div class="score-bar-fill" style="width: ${mathBarWidth}%; background: ${getScoreBarColor(model.mathScore)}"></div>
                </div>
              </div>
            </td>
            <td class="price-cell">${priceDisplay}</td>
            <td class="context-cell">${formatNumber(model.contextWindow)}</td>
            <td class="date-cell">${model.releasedAt}</td>
          </tr>
        `;
      })
      .join("");

    elements.tableBody.innerHTML = html;
  }

  function renderStats(models) {
    const total = MODELS.length;
    const domestic = MODELS.filter((m) => m.access === "domestic").length;
    const international = MODELS.filter((m) => m.access === "international").length;
    const openSource = MODELS.filter((m) => m.openSource).length;

    elements.statsTotal.textContent = total;
    elements.statsDomestic.textContent = domestic;
    elements.statsInternational.textContent = international;
    elements.statsOpenSource.textContent = openSource;
  }

  function render() {
    const models = getFilteredModels();
    renderTable(models);
  }

  // ---- Event Handlers ----
  function onSearchInput(e) {
    state.searchQuery = e.target.value.trim();
    state.currentPage = 1;
    render();
  }

  function setAccessFilter(filter) {
    state.accessFilter = filter;
    state.currentPage = 1;
    updateFilterButtons();
    render();
  }

  function setOpenSourceFilter(filter) {
    state.openSourceFilter = filter;
    state.currentPage = 1;
    updateFilterButtons();
    render();
  }

  function updateFilterButtons() {
    // Access filters
    elements.filterAll.classList.toggle("active", state.accessFilter === "all");
    elements.filterDomestic.classList.toggle("active", state.accessFilter === "domestic");
    elements.filterInternational.classList.toggle("active", state.accessFilter === "international");

    // Open source filters (toggle behavior - active when selected, inactive when "all")
    elements.filterOpen.classList.toggle("active", state.openSourceFilter === "open");
    elements.filterClosed.classList.toggle("active", state.openSourceFilter === "closed");
  }

  function onSortChange(e) {
    const value = e.target.value;
    const [key, dir] = value.split(":");
    state.sortBy = key;
    state.sortDir = dir;
    render();
    updateSortHeaders();
  }

  function onHeaderClick(column) {
    if (state.sortBy === column) {
      state.sortDir = state.sortDir === "desc" ? "asc" : "desc";
    } else {
      state.sortBy = column;
      state.sortDir = "desc";
    }
    render();
    updateSortHeaders();
    updateSortSelect();
  }

  function updateSortHeaders() {
    document.querySelectorAll(".sortable-header").forEach((th) => {
      const column = th.dataset.column;
      const arrow = th.querySelector(".sort-arrow");
      if (column === state.sortBy) {
        th.classList.add("sorted");
        arrow.textContent = state.sortDir === "desc" ? "▼" : "▲";
      } else {
        th.classList.remove("sorted");
        arrow.textContent = "";
      }
    });
  }

  function updateSortSelect() {
    elements.sortSelect.value = `${state.sortBy}:${state.sortDir}`;
  }

  // ---- Theme Toggle ----
  function initTheme() {
    const savedTheme = localStorage.getItem("leaderboard-theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      state.theme = savedTheme;
    }
    applyTheme();
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const icon = elements.themeToggle.querySelector(".icon");
    const label = elements.themeToggle.querySelector(".label");
    if (state.theme === "light") {
      icon.textContent = "☀️";
      label.textContent = "白天";
    } else {
      icon.textContent = "🌙";
      label.textContent = "夜间";
    }
  }

  function toggleTheme() {
    state.theme = state.theme === "dark" ? "light" : "dark";
    localStorage.setItem("leaderboard-theme", state.theme);
    applyTheme();
  }

  // ---- Init ----
  function init() {
    initElements();

    // Search
    elements.searchInput.addEventListener("input", onSearchInput);

    // Access filters
    elements.filterAll.addEventListener("click", () => setAccessFilter("all"));
    elements.filterDomestic.addEventListener("click", () => setAccessFilter("domestic"));
    elements.filterInternational.addEventListener("click", () => setAccessFilter("international"));

    // Open source filters
    elements.filterOpen.addEventListener("click", () => {
      setOpenSourceFilter(state.openSourceFilter === "open" ? "all" : "open");
    });
    elements.filterClosed.addEventListener("click", () => {
      setOpenSourceFilter(state.openSourceFilter === "closed" ? "all" : "closed");
    });

    // Sort select
    elements.sortSelect.addEventListener("change", onSortChange);

    // Sortable headers
    document.querySelectorAll(".sortable-header").forEach((th) => {
      th.addEventListener("click", () => onHeaderClick(th.dataset.column));
    });

    // Theme toggle
    elements.themeToggle.addEventListener("click", toggleTheme);

    // Initialize theme
    initTheme();

    // Initial render
    renderStats();
    updateFilterButtons();
    updateSortHeaders();
    render();
  }

  // Start
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
