const params = new URLSearchParams(location.search);
const input = document.querySelector("#q");
const query = params.get("q") || "";
if (input) input.value = query;
const topSearch = document.querySelector(".site-search input[name=\"q\"]");
if (topSearch) topSearch.value = query;
const statusMessage = document.querySelector("#search-status");
const list = document.querySelector("#search-results");
const empty = document.querySelector("#search-empty");
if (query && list && statusMessage) {
  statusMessage.textContent = "正在搜索文章…";
  statusMessage.setAttribute("aria-busy", "true");
  if (empty) empty.hidden = true;
  list.replaceChildren();
  if (document.querySelector("[data-search]")?.dataset.hasPosts !== "true") {
    statusMessage.removeAttribute("aria-busy");
    statusMessage.textContent = "当前暂无可搜索文章。";
    if (empty) {
      empty.textContent = "当前暂无可搜索文章。";
      empty.hidden = false;
    }
  } else try {
    const pagefind = await import("/pagefind/pagefind.js");
    const result = await pagefind.search(query);
    const results = await Promise.all(result.results.slice(0, 20).map((item) => item.data()));
    statusMessage.textContent = `${result.results.length} 条结果`;
    statusMessage.removeAttribute("aria-busy");
    for (const item of results) {
      const row = document.createElement("li");
      const link = document.createElement("a");
      link.href = item.url;
      link.textContent = item.meta.title || item.url;
      const article = document.createElement("article");
      article.className = "search-result";
      const title = document.createElement("h2");
      title.append(link);
      const excerpt = document.createElement("p");
      excerpt.className = "muted";
      excerpt.textContent = item.meta.summary || item.excerpt.replace(/<[^>]*>/g, "").replace(item.meta.title || "", "").trim();
      const category = document.createElement("span");
      category.className = "tag";
      const categoryName = { deals: "羊毛", cloud: "云主机", news: "快报", llm: "LLM 额度", guides: "教程", pitfalls: "避坑" };
      category.textContent = categoryName[item.meta.category] || item.meta.category || "文章";
      const date = document.createElement("time");
      date.className = "meta";
      const checkedAt = item.meta.verified_at;
      if (checkedAt) {
        date.dateTime = checkedAt;
        date.textContent = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", dateStyle: "medium" }).format(new Date(checkedAt));
      }
      article.append(category, title, excerpt);
      if (checkedAt) article.append(date);
      row.append(article);
      list.append(row);
    }
    if (empty) empty.hidden = results.length > 0;
  } catch {
    statusMessage.removeAttribute("aria-busy");
    statusMessage.textContent = "搜索暂时不可用，请稍后重试。";
  }
}

