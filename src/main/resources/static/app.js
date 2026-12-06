const form = document.querySelector("#search-form");
const results = document.querySelector("#results");
const statusMessage = document.querySelector("#status");
const resultsTitle = document.querySelector("#results-title");
const resultsCount = document.querySelector("#results-count");
const attribution = document.querySelector("#attribution");
const searchButton = document.querySelector("#search-button");
const resultsTools = document.querySelector("#results-tools");
const sortOptions = document.querySelector("#sort-options");
const typeFilter = document.querySelector("#type-filter");
const typeFilterWrap = document.querySelector("#type-filter-wrap");
const departureFilter = document.querySelector("#departure-filter");
const fareFilter = document.querySelector("#fare-filter");
const fareFilterWrap = document.querySelector("#fare-filter-wrap");
const recentSearches = document.querySelector("#recent-searches");
const recentSearchList = document.querySelector("#recent-search-list");
const clearRecentSearches = document.querySelector("#clear-recent-searches");
const offersGrid = document.querySelector("#offers-grid");
const recentSearchStorageKey = "busbooking.recentSearches";
const offerReviewWindowDays = 7;
const curatedOffers = [
  {
    provider: "AbhiBus",
    category: "First booking",
    discount: "Up to ₹500 off",
    title: "First bus booking",
    code: "ABHIFIRST",
    details: "For first-time bookings. Check minimum fare and eligibility on AbhiBus.",
    checkedAt: "2026-12-06",
    validUntil: null,
    url: "https://www.abhibus.com/bus-ticket-offers"
  },
  {
    provider: "redBus",
    category: "Bus tickets",
    discount: "Save up to ₹500",
    title: "Bus booking offer",
    code: "",
    details: "Check the offer page for the applicable coupon, routes and payment terms.",
    checkedAt: "2026-12-06",
    validUntil: "2026-12-31",
    url: "https://www.redbus.in/offers"
  }
];
let allOptions = [];
const fromInput = form.elements.from;
const toInput = form.elements.to;
const dateInput = form.elements.date;
const fromAutocomplete = configurePlaceAutocomplete(fromInput, document.querySelector("#from-suggestions"));
const toAutocomplete = configurePlaceAutocomplete(toInput, document.querySelector("#to-suggestions"));

const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);
dateInput.min = formatDate(new Date());
dateInput.value = formatDate(tomorrow);
updateDateShortcutState();

form.addEventListener("submit", searchBuses);
dateInput.addEventListener("change", updateDateShortcutState);
document.querySelectorAll(".date-shortcut").forEach((button) => {
  button.addEventListener("click", () => {
    const date = new Date();
    date.setDate(date.getDate() + Number(button.dataset.dateOffset));
    dateInput.value = formatDate(date);
    updateDateShortcutState();
  });
});
sortOptions.addEventListener("change", renderFilteredOptions);
typeFilter.addEventListener("change", renderFilteredOptions);
departureFilter.addEventListener("change", renderFilteredOptions);
fareFilter.addEventListener("input", renderFilteredOptions);
document.querySelector("#clear-filters").addEventListener("click", resetFilters);
clearRecentSearches.addEventListener("click", clearSavedRecentSearches);
renderRecentSearches();
renderOffers();

document.querySelector("#swap-button").addEventListener("click", () => {
  const origin = fromInput.value;
  const originId = fromInput.dataset.placeId;
  fromInput.value = toInput.value;
  copyPlaceId(fromInput, toInput.dataset.placeId);
  toInput.value = origin;
  copyPlaceId(toInput, originId);
  fromAutocomplete.close();
  toAutocomplete.close();
});

async function searchBuses(event) {
  event.preventDefault();
  fromAutocomplete.close();
  toAutocomplete.close();
  clearResults();
  setStatus("Searching listings. Live searches can take a little while.");
  searchButton.disabled = true;

  const query = new URLSearchParams({
    from: fromInput.dataset.placeId || fromInput.value.trim(),
    to: toInput.dataset.placeId || toInput.value.trim(),
    date: dateInput.value,
    passengers: form.elements.passengers.value
  });
  const search = {
    from: fromInput.value.trim(),
    fromId: fromInput.dataset.placeId || "",
    to: toInput.value.trim(),
    toId: toInput.dataset.placeId || "",
    date: dateInput.value,
    passengers: form.elements.passengers.value
  };
  results.append(...createLoadingCards());

  try {
    const response = await fetch(`/api/journeys/search?${query}`);
    const payload = await response.json();

    if (!response.ok) {
      const message = payload.detail || payload.message || `Search failed (${response.status}).`;
      throw new Error(response.status === 429
        ? `${message} Please wait before searching again.`
        : message);
    }

    showBusOptions(payload);
    saveRecentSearch(search);
  } catch (error) {
    results.replaceChildren();
    setStatus(error.message || "Could not reach the travel search service. Please try again.", true);
  } finally {
    searchButton.disabled = false;
  }
}

function configurePlaceAutocomplete(input, listbox) {
  const container = input.closest(".autocomplete");
  const cache = new Map();
  let debounceTimer;
  let requestController;
  let activeIndex = -1;

  function close() {
    listbox.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    activeIndex = -1;
  }

  function renderPlaces(places) {
    listbox.replaceChildren();
    activeIndex = -1;
    const validPlaces = places.filter((place) => place && place.id && place.name);

    if (validPlaces.length === 0) {
      listbox.append(element("div", "suggestion-status", "No matching places found."));
      listbox.hidden = false;
      input.setAttribute("aria-expanded", "true");
      return;
    }

    validPlaces.forEach((place, index) => {
      const option = element("button", "suggestion", "");
      option.type = "button";
      option.id = `${input.id}-option-${index}`;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      option.append(element("span", "suggestion-name", place.name));
      if (place.state) {
        option.append(element("span", "suggestion-state", place.state));
      }
      option.addEventListener("mousedown", (event) => event.preventDefault());
      option.addEventListener("click", () => selectPlace(place));
      listbox.append(option);
    });

    listbox.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }

  function selectPlace(place) {
    input.value = place.name;
    input.dataset.placeId = place.id;
    close();
  }

  async function loadPlaces(query, signal) {
    const cacheKey = query.toLocaleLowerCase();
    if (cache.has(cacheKey)) {
      renderPlaces(cache.get(cacheKey));
      return;
    }

    try {
      const response = await fetch(`/api/journeys/places?q=${encodeURIComponent(query)}`, { signal });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.detail || payload.message || "Place suggestions are unavailable.");
      }
      const places = Array.isArray(payload.places) ? payload.places : [];
      cache.set(cacheKey, places);
      if (cache.size > 40) {
        cache.delete(cache.keys().next().value);
      }
      renderPlaces(places);
    } catch (error) {
      if (error.name !== "AbortError") {
        listbox.replaceChildren(element("div", "suggestion-status", "Suggestions unavailable. You can enter the place name."));
        listbox.hidden = false;
        input.setAttribute("aria-expanded", "true");
      }
    }
  }

  input.addEventListener("input", () => {
    delete input.dataset.placeId;
    clearTimeout(debounceTimer);
    if (requestController) {
      requestController.abort();
    }

    const query = input.value.trim();
    if (!query) {
      close();
      return;
    }

    close();
    debounceTimer = setTimeout(() => {
      requestController = new AbortController();
      loadPlaces(query, requestController.signal);
    }, 300);
  });

  input.addEventListener("keydown", (event) => {
    const options = listbox.hidden
      ? []
      : Array.from(listbox.querySelectorAll('[role="option"]'));
    if (event.key === "Escape") {
      close();
    } else if (event.key === "ArrowDown" && options.length > 0) {
      event.preventDefault();
      activeIndex = (activeIndex + 1) % options.length;
      updateActiveOption(options);
    } else if (event.key === "ArrowUp" && options.length > 0) {
      event.preventDefault();
      activeIndex = activeIndex <= 0 ? options.length - 1 : activeIndex - 1;
      updateActiveOption(options);
    } else if (event.key === "Enter" && activeIndex >= 0 && options[activeIndex]) {
      event.preventDefault();
      options[activeIndex].click();
    }
  });

  document.addEventListener("pointerdown", (event) => {
    if (!container.contains(event.target)) {
      close();
    }
  });

  return { close };

  function updateActiveOption(options) {
    options.forEach((option, index) => {
      const isActive = index === activeIndex;
      option.setAttribute("aria-selected", String(isActive));
      if (isActive) {
        input.setAttribute("aria-activedescendant", option.id);
        option.scrollIntoView({ block: "nearest" });
      }
    });
  }
}

function copyPlaceId(target, placeId) {
  if (placeId) {
    target.dataset.placeId = placeId;
  } else {
    delete target.dataset.placeId;
  }
}

function showBusOptions(payload) {
  const from = payload.from && payload.from.name ? payload.from.name : fromInput.value.trim();
  const to = payload.to && payload.to.name ? payload.to.name : toInput.value.trim();
  resultsTitle.textContent = `${from} to ${to}`;

  const busGroup = Array.isArray(payload.modes)
    ? payload.modes.find((group) => group.mode === "bus")
    : null;
  const options = busGroup && Array.isArray(busGroup.options) ? busGroup.options : [];
  allOptions = options;
  results.replaceChildren();

  if (options.length === 0) {
    setStatus("No bus listings were returned for this route and date. Try another route or date.");
    resultsTools.hidden = true;
  } else {
    setStatus(
      `${options.length} listing${options.length === 1 ? "" : "s"} found · ` +
      `${payload.data === "live" ? "searched now" : "stored result"} · ` +
      `data read ${formatTimestamp(payload.readAt)}`
    );
    configureResultsTools(options);
    resultsTools.hidden = false;
    renderFilteredOptions();
  }

  showAttribution(payload.attribution);
}

function createJourneyCard(option) {
  const card = element("article", "journey-card");
  const details = element("div", "journey-details");
  const topLine = element("div", "journey-topline");
  topLine.append(element("span", "operator-name", option.operator || option.title || "Bus operator"));
  if (option.subtitle) {
    topLine.append(element("span", "bus-type", option.subtitle));
  }
  details.append(topLine);

  const times = element("div", "journey-times");
  times.append(timeBlock(option.depart, "Departure"));
  times.append(element("span", "route-line", ""));
  times.append(timeBlock(option.arrive, "Arrival"));
  details.append(times);

  const metadata = element("div", "journey-bottom");
  metadata.append(element("span", "journey-meta", formatDuration(option.durationMin)));
  if (Number.isFinite(option.stops)) {
    metadata.append(element("span", "journey-meta", `${option.stops} stop${option.stops === 1 ? "" : "s"}`));
  }
  metadata.append(element("span", `fare-badge ${option.fare === "estimated" ? "estimated" : ""}`,
    option.fare === "estimated" ? "Indicative fare" : "Listed fare"));
  if (option.source && option.source.name) {
    metadata.append(element("span", "journey-meta", `Source: ${option.source.name}`));
  }
  details.append(metadata);

  const side = element("div", "card-side");
  const priceBlock = element("div", "price-block");
  const price = Number.isFinite(option.price)
    ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(option.price)
    : "Fare unavailable";
  priceBlock.append(element("div", "price", price));
  if (option.priceNote) {
    priceBlock.append(element("div", "price-note", option.priceNote));
  }
  side.append(priceBlock);

  const bookingLink = validHttpUrl(option.bookingLinks && option.bookingLinks[0] && option.bookingLinks[0].url);
  if (bookingLink) {
    const link = element("a", "book-link", "Continue to operator ↗");
    link.href = bookingLink.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    side.append(link);
  } else {
    side.append(element("span", "no-link", "No booking link provided"));
  }

  card.append(details, side);
  return card;
}

function timeBlock(value, label) {
  const block = element("div", "time-block");
  const date = value ? new Date(value) : null;
  block.append(element("strong", "", date && !Number.isNaN(date.getTime())
    ? date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })
    : "Time unavailable"));
  block.append(element("span", "", date && !Number.isNaN(date.getTime())
    ? `${label} · ${date.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
    : label));
  return block;
}

function showAttribution(text) {
  attribution.hidden = false;
  attribution.textContent = `${text || ""} Availability and final fare are confirmed by the operator, not by this app.`;
}

function clearResults() {
  allOptions = [];
  results.replaceChildren();
  resultsCount.textContent = "";
  resultsTools.hidden = true;
  attribution.replaceChildren();
  attribution.hidden = true;
}

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
}

function element(tagName, className, text) {
  const node = document.createElement(tagName);
  if (className) {
    node.className = className;
  }
  if (text) {
    node.textContent = text;
  }
  return node;
}

function validHttpUrl(value) {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

function formatDuration(minutes) {
  if (!Number.isFinite(minutes) || minutes < 0) {
    return "Duration unavailable";
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return hours > 0 ? `${hours}h ${remainingMinutes}m` : `${remainingMinutes}m`;
}

function formatTimestamp(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "time unavailable";
}

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createLoadingCards() {
  return Array.from({ length: 3 }, () => {
    const card = element("div", "journey-card skeleton-card");
    card.setAttribute("aria-hidden", "true");
    card.append(element("span", "skeleton skeleton-title"));
    card.append(element("span", "skeleton skeleton-line"));
    card.append(element("span", "skeleton skeleton-line short"));
    return card;
  });
}

function configureResultsTools(options) {
  const types = [...new Set(options
    .map((option) => typeof option.subtitle === "string" ? option.subtitle.trim() : "")
    .filter(Boolean))].sort((a, b) => a.localeCompare(b));
  typeFilter.replaceChildren(new Option("All bus types", "all"));
  types.forEach((type) => typeFilter.add(new Option(type, type)));
  typeFilterWrap.hidden = types.length === 0;

  const fares = options.map((option) => option.price).filter(Number.isFinite);
  fareFilterWrap.hidden = fares.length === 0;
  fareFilter.value = "";
  fareFilter.max = fares.length ? String(Math.ceil(Math.max(...fares))) : "";
  typeFilter.value = "all";
  departureFilter.value = "any";
  sortOptions.value = "recommended";
}

function renderFilteredOptions() {
  if (allOptions.length === 0) {
    return;
  }

  const maxFare = fareFilter.value === "" ? null : Number(fareFilter.value);
  const filtered = allOptions.filter((option) => {
    if (typeFilter.value !== "all" && option.subtitle !== typeFilter.value) {
      return false;
    }
    if (maxFare !== null && Number.isFinite(option.price) && option.price > maxFare) {
      return false;
    }
    return matchesDeparture(option.depart, departureFilter.value);
  });

  const sorted = filtered.map((option, index) => ({ option, index }));
  sorted.sort((a, b) => {
    const difference = compareOptions(a.option, b.option, sortOptions.value);
    return difference || a.index - b.index;
  });

  results.replaceChildren();
  resultsCount.textContent = `Showing ${sorted.length} of ${allOptions.length} option${allOptions.length === 1 ? "" : "s"}`;
  if (sorted.length === 0) {
    results.append(element("div", "empty-results",
      "No listings match these filters. Try clearing a filter to see more options."));
    return;
  }
  sorted.forEach(({ option }) => results.append(createJourneyCard(option)));
}

function compareOptions(left, right, sortBy) {
  if (sortBy === "recommended") {
    return 0;
  }

  const getTime = (option) => {
    const time = option.depart ? new Date(option.depart).getTime() : NaN;
    return Number.isFinite(time) ? time : Number.POSITIVE_INFINITY;
  };
  const getDuration = (option) => Number.isFinite(option.durationMin)
    ? option.durationMin
    : Number.POSITIVE_INFINITY;
  const getPrice = (option) => Number.isFinite(option.price)
    ? option.price
    : Number.POSITIVE_INFINITY;

  if (sortBy === "price") {
    return getPrice(left) - getPrice(right);
  }
  if (sortBy === "departure") {
    return getTime(left) - getTime(right);
  }
  return getDuration(left) - getDuration(right);
}

function matchesDeparture(value, period) {
  if (period === "any") {
    return true;
  }
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return false;
  }
  const hour = date.getHours();
  if (period === "morning") {
    return hour >= 5 && hour < 12;
  }
  if (period === "afternoon") {
    return hour >= 12 && hour < 17;
  }
  if (period === "evening") {
    return hour >= 17 && hour < 21;
  }
  return hour >= 21 || hour < 5;
}

function resetFilters() {
  sortOptions.value = "recommended";
  typeFilter.value = "all";
  departureFilter.value = "any";
  fareFilter.value = "";
  renderFilteredOptions();
}

function renderRecentSearches() {
  let saved = [];
  try {
    const parsed = JSON.parse(localStorage.getItem(recentSearchStorageKey) || "[]");
    if (Array.isArray(parsed)) {
      saved = parsed.filter((search) => search && search.from && search.to && search.date);
    }
  } catch (error) {
    console.warn("Recent searches could not be loaded from this browser.", error);
  }

  recentSearchList.replaceChildren();
  recentSearches.hidden = saved.length === 0;
  saved.forEach((search) => {
    const button = element("button", "recent-search", `${search.from} → ${search.to}`);
    button.type = "button";
    button.append(element("span", "recent-search-date", formatShortDate(search.date)));
    button.addEventListener("click", () => {
      fromInput.value = search.from;
      toInput.value = search.to;
      dateInput.value = search.date;
      form.elements.passengers.value = search.passengers || "1";
      copyPlaceId(fromInput, search.fromId);
      copyPlaceId(toInput, search.toId);
      form.requestSubmit();
    });
    recentSearchList.append(button);
  });
}

function renderOffers() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const currentOffers = curatedOffers.filter((offer) => {
    const checkedAt = new Date(`${offer.checkedAt}T00:00:00`);
    const daysSinceCheck = (today - checkedAt) / 86400000;
    if (Number.isNaN(checkedAt.getTime()) || daysSinceCheck < 0 || daysSinceCheck > offerReviewWindowDays) {
      return false;
    }
    if (!offer.validUntil) {
      return true;
    }
    const validUntil = new Date(`${offer.validUntil}T23:59:59`);
    return !Number.isNaN(validUntil.getTime()) && today <= validUntil;
  });

  offersGrid.replaceChildren();
  if (currentOffers.length === 0) {
    const emptyState = element("div", "offers-empty");
    emptyState.append(element("p", "", "No recently verified offers right now. Check the official pages for current deals:"));
    const sourceLinks = element("div", "offers-source-links");
    curatedOffers.forEach((offer) => {
      const link = element("a", "", offer.provider);
      link.href = offer.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      sourceLinks.append(link);
    });
    emptyState.append(sourceLinks);
    offersGrid.append(emptyState);
    return;
  }

  currentOffers.forEach((offer) => {
    const card = element("article", "offer-card");
    const heading = element("div", "offer-card-heading");
    heading.append(element("span", "offer-provider", offer.provider));
    heading.append(element("span", "offer-category", offer.category));
    card.append(heading);
    card.append(element("p", "offer-discount", offer.discount));
    card.append(element("h3", "offer-title", offer.title));
    card.append(element("p", "offer-details", offer.details));

    if (offer.code) {
      const codeLine = element("p", "offer-code-line");
      codeLine.append(document.createTextNode("Code "));
      codeLine.append(element("code", "offer-code", offer.code));
      card.append(codeLine);
    }

    const validity = offer.validUntil
      ? `Valid till ${formatShortDate(offer.validUntil)}`
      : "Expiry not listed; check partner terms";
    card.append(element("p", "offer-validity", validity));

    const link = element("a", "offer-link", `Check on ${offer.provider} ↗`);
    link.href = offer.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    card.append(link);

    card.append(element("p", "offer-checked", `Verified ${formatShortDate(offer.checkedAt)}`));
    offersGrid.append(card);
  });
}

function saveRecentSearch(search) {
  try {
    const existing = JSON.parse(localStorage.getItem(recentSearchStorageKey) || "[]");
    const saved = Array.isArray(existing) ? existing : [];
    const remaining = saved.filter((item) =>
      item.from !== search.from || item.to !== search.to || item.date !== search.date);
    localStorage.setItem(recentSearchStorageKey, JSON.stringify([search, ...remaining].slice(0, 4)));
    renderRecentSearches();
  } catch (error) {
    console.warn("Recent searches could not be saved in this browser.", error);
  }
}

function clearSavedRecentSearches() {
  try {
    localStorage.removeItem(recentSearchStorageKey);
  } catch (error) {
    console.warn("Recent searches could not be cleared from this browser.", error);
  }
  renderRecentSearches();
}

function formatShortDate(value) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function updateDateShortcutState() {
  document.querySelectorAll(".date-shortcut").forEach((button) => {
    const date = new Date();
    date.setDate(date.getDate() + Number(button.dataset.dateOffset));
    button.setAttribute("aria-pressed", String(dateInput.value === formatDate(date)));
  });
}
