// ==========================================
// 1. Настройки API
// ==========================================
// Бесплатное публичное API случайных цитат (возвращает { id, quote, author })
const API_RANDOM_URL = "https://dummyjson.com/quotes/random";
const API_LIST_URL = "https://dummyjson.com/quotes?limit=150";

// Ключевые слова для распределения цитат из API по категориям
const CATEGORY_KEYWORDS = {
  "Мотивация": ["dream", "work", "action", "do", "start", "believe", "courage", "can", "future", "effort", "goal"],
  "Мудрость": ["know", "wise", "mind", "truth", "think", "learn", "time", "change", "understand", "silence"],
  "Успех": ["success", "win", "fail", "great", "victory", "achieve", "opportunity", "power", "best"],
  "Жизнь": ["life", "live", "love", "happy", "world", "heart", "people", "friend", "day"]
};

// Резервные цитаты на случай отсутствия интернета
const FALLBACK_QUOTES = [
  {
    id: 101,
    quote: "The only way to do great work is to love what you do.",
    author: "Steve Jobs",
    category: "Мотивация"
  },
  {
    id: 102,
    quote: "Success is walking from failure to failure with no loss of enthusiasm.",
    author: "Winston Churchill",
    category: "Успех"
  },
  {
    id: 103,
    quote: "Life is what happens when you're busy making other plans.",
    author: "John Lennon",
    category: "Жизнь"
  }
];

// ==========================================
// 2. Поиск DOM-элементов
// ==========================================
const quoteContent = document.getElementById("quoteContent");
const quoteTextEl = document.getElementById("quoteText");
const quoteAuthorEl = document.getElementById("quoteAuthor");
const quoteSourceEl = document.getElementById("quoteSource");
const authorInitialsEl = document.getElementById("authorInitials");
const quoteCategoryEl = document.getElementById("quoteCategory");
const quoteIdEl = document.getElementById("quoteId");
const errorBannerEl = document.getElementById("errorBanner");

const newQuoteBtn = document.getElementById("newQuoteBtn");
const newQuoteBtnText = document.getElementById("newQuoteBtnText");
const copyBtn = document.getElementById("copyBtn");
const favBtn = document.getElementById("favBtn");
const tweetBtn = document.getElementById("tweetBtn");

const favCountEl = document.getElementById("favCount");
const favoritesPanel = document.getElementById("favoritesPanel");
const favoritesList = document.getElementById("favoritesList");
const toggleFavPanelBtn = document.getElementById("toggleFavPanelBtn");
const categoriesContainer = document.getElementById("categoriesContainer");

const themeToggleBtn = document.getElementById("themeToggleBtn");
const themeIcon = document.getElementById("themeIcon");
const toast = document.getElementById("toast");

// ==========================================
// 3. Состояние приложения
// ==========================================
let activeCategory = "all";
let currentQuote = null;
let cachedApiQuotes = [];
let favorites = JSON.parse(localStorage.getItem("emir_api_fav_quotes") || "[]");
let toastTimer = null;

// ==========================================
// 4. Вспомогательные функции
// ==========================================
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function getInitials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function detectCategory(text = "") {
  const lower = text.toLowerCase();
  for (const [category, words] of Object.entries(CATEGORY_KEYWORDS)) {
    if (words.some(word => lower.includes(word))) {
      return category;
    }
  }
  return "Мудрость";
}

function setLoading(isLoading) {
  newQuoteBtn.disabled = isLoading;
  newQuoteBtn.classList.toggle("loading", isLoading);
  newQuoteBtnText.textContent = isLoading ? "Загрузка..." : "Новая цитата";
  quoteContent.classList.toggle("fade-out", isLoading);
}

function updateTweetLink(quoteObj) {
  const shareText = `"${quoteObj.quote}" — ${quoteObj.author}`;
  tweetBtn.href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
}

// ==========================================
// 5. Работа с API (fetch)
// ==========================================
async function fetchRandomFromApi() {
  const response = await fetch(API_RANDOM_URL);
  if (!response.ok) {
    throw new Error(`Ошибка сервера: ${response.status}`);
  }
  const data = await response.json(); // { id, quote, author }
  if (!data || typeof data.quote !== "string") {
    throw new Error("Некорректный формат ответа API");
  }
  return {
    id: data.id,
    quote: data.quote,
    author: data.author || "Unknown Author",
    category: detectCategory(data.quote)
  };
}

async function fetchQuoteByCategory(category) {
  // Загружаем список цитат из API один раз и кэшируем
  if (cachedApiQuotes.length === 0) {
    const response = await fetch(API_LIST_URL);
    if (!response.ok) {
      throw new Error(`Ошибка загрузки списка: ${response.status}`);
    }
    const data = await response.json();
    cachedApiQuotes = (data.quotes || []).map(item => ({
      id: item.id,
      quote: item.quote,
      author: item.author || "Unknown Author",
      category: detectCategory(item.quote)
    }));
  }

  const keywords = CATEGORY_KEYWORDS[category] || [];
  let matching = cachedApiQuotes.filter(item => {
    const lower = item.quote.toLowerCase();
    return keywords.some(word => lower.includes(word));
  });

  if (matching.length === 0) {
    matching = cachedApiQuotes;
  }

  const withoutCurrent = currentQuote
    ? matching.filter(item => item.id !== currentQuote.id)
    : matching;
  const pool = withoutCurrent.length > 0 ? withoutCurrent : matching;

  const chosen = pool[Math.floor(Math.random() * pool.length)];
  return { ...chosen, category };
}

async function loadQuote() {
  errorBannerEl.classList.add("hidden");
  setLoading(true);

  try {
    const quoteData = activeCategory === "all"
      ? await fetchRandomFromApi()
      : await fetchQuoteByCategory(activeCategory);

    currentQuote = quoteData;
    renderQuote(currentQuote, "DummyJSON Quotes API");
  } catch (error) {
    console.error("Ошибка при загрузке цитаты из API:", error);
    errorBannerEl.textContent = "Не удалось подключиться к API. Показана резервная цитата.";
    errorBannerEl.classList.remove("hidden");

    const fallback = FALLBACK_QUOTES[Math.floor(Math.random() * FALLBACK_QUOTES.length)];
    currentQuote = fallback;
    renderQuote(currentQuote, "Офлайн-режим");
  } finally {
    setLoading(false);
  }
}

// ==========================================
// 6. Отрисовка интерфейса
// ==========================================
function renderQuote(quoteObj, sourceLabel) {
  quoteTextEl.textContent = quoteObj.quote;
  quoteAuthorEl.textContent = quoteObj.author;
  authorInitialsEl.textContent = getInitials(quoteObj.author);
  quoteCategoryEl.textContent = quoteObj.category;
  quoteIdEl.textContent = `#${quoteObj.id}`;
  quoteSourceEl.textContent = sourceLabel;

  updateTweetLink(quoteObj);
  updateFavoritesUI();
}

function updateFavoritesUI() {
  const isFav = currentQuote && favorites.some(item => item.id === currentQuote.id);
  favBtn.classList.toggle("liked", Boolean(isFav));
  favBtn.querySelector("svg").setAttribute("fill", isFav ? "currentColor" : "none");
  favCountEl.textContent = favorites.length;

  if (favorites.length === 0) {
    favoritesList.innerHTML =
      '<p class="empty-state">У вас пока нет сохранённых цитат. Нажмите на сердечко, чтобы сохранить.</p>';
    return;
  }

  favoritesList.innerHTML = favorites
    .map(
      item => `
      <div class="fav-item">
        <div>
          «${item.quote}»
          <span class="fav-item-author">— ${item.author}</span>
        </div>
        <button class="remove-fav" data-id="${item.id}" type="button" title="Удалить">×</button>
      </div>
    `
    )
    .join("");
}

// ==========================================
// 7. Обработчики событий
// ==========================================
newQuoteBtn.addEventListener("click", loadQuote);

categoriesContainer.addEventListener("click", event => {
  const pill = event.target.closest(".category-pill");
  if (!pill || newQuoteBtn.disabled) return;

  document.querySelectorAll(".category-pill").forEach(el => el.classList.remove("active"));
  pill.classList.add("active");
  activeCategory = pill.dataset.category;
  loadQuote();
});

copyBtn.addEventListener("click", async () => {
  if (!currentQuote) return;
  const formatted = `"${currentQuote.quote}" — ${currentQuote.author}`;
  try {
    await navigator.clipboard.writeText(formatted);
    showToast("Цитата скопирована!");
  } catch {
    showToast("Не удалось скопировать");
  }
});

favBtn.addEventListener("click", () => {
  if (!currentQuote) return;
  const exists = favorites.some(item => item.id === currentQuote.id);

  if (exists) {
    favorites = favorites.filter(item => item.id !== currentQuote.id);
    showToast("Удалено из избранного");
  } else {
    favorites.unshift(currentQuote);
    showToast("Сохранено в избранное");
  }

  localStorage.setItem("emir_api_fav_quotes", JSON.stringify(favorites));
  updateFavoritesUI();
});

favoritesList.addEventListener("click", event => {
  const removeBtn = event.target.closest(".remove-fav");
  if (!removeBtn) return;

  const id = Number(removeBtn.dataset.id);
  favorites = favorites.filter(item => item.id !== id);
  localStorage.setItem("emir_api_fav_quotes", JSON.stringify(favorites));
  updateFavoritesUI();
});

toggleFavPanelBtn.addEventListener("click", () => {
  favoritesPanel.classList.toggle("open");
});

// Переключение темы (Dark / Light)
const savedTheme = localStorage.getItem("emir_quotes_theme") || "dark";
if (savedTheme === "light") {
  document.documentElement.setAttribute("data-theme", "light");
  themeIcon.textContent = "🌙";
}

themeToggleBtn.addEventListener("click", () => {
  const isLight = document.documentElement.getAttribute("data-theme") === "light";
  if (isLight) {
    document.documentElement.removeAttribute("data-theme");
    localStorage.setItem("emir_quotes_theme", "dark");
    themeIcon.textContent = "☀️";
  } else {
    document.documentElement.setAttribute("data-theme", "light");
    localStorage.setItem("emir_quotes_theme", "light");
    themeIcon.textContent = "🌙";
  }
});

// Быстрая генерация по клавише Пробел
document.addEventListener("keydown", event => {
  if (event.code === "Space" && document.activeElement.tagName !== "BUTTON") {
    event.preventDefault();
    if (!newQuoteBtn.disabled) {
      loadQuote();
    }
  }
});

// ==========================================
// 8. Инициализация при загрузке страницы
// ==========================================
updateFavoritesUI();
loadQuote();
