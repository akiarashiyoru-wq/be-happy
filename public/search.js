const params = new URLSearchParams(location.search);
const input = document.querySelector("#q");
const query = params.get("q") || "";
if (input) input.value = query;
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
      const excerpt = document.createElement("p");
      excerpt.textContent = item.excerpt.replace(/<[^>]*>/g, "");
      row.append(link, excerpt);
      list.append(row);
    }
    if (empty) empty.hidden = results.length > 0;
  } catch {
    statusMessage.removeAttribute("aria-busy");
    statusMessage.textContent = "搜索暂时不可用，请稍后重试。";
  }
}

