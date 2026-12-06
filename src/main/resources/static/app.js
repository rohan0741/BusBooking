const form = document.querySelector("#search-form");
const results = document.querySelector("#results");
const statusMessage = document.querySelector("#status");
const resultsTitle = document.querySelector("#results-title");
const resultsCount = document.querySelector("#results-count");
const attribution = document.querySelector("#attribution");
const searchButton = document.querySelector("#search-button");
const fromInput = form.elements.from;
const toInput = form.elements.to;
const dateInput = form.elements.date;
const fromAutocomplete = configurePlaceAutocomplete(fromInput, document.querySelector("#from-suggestions"));
const toAutocomplete = configurePlaceAutocomplete(toInput, document.querySelector("#to-suggestions"));

const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);
dateInput.min = formatDate(new Date());
dateInput.value = formatDate(tomorrow);

form.addEventListener("submit", searchBuses);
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
  } catch (error) {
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

  if (options.length === 0) {
    setStatus("No bus listings were returned for this route and date. Try another route or date.");
  } else {
    setStatus(
      `${options.length} listing${options.length === 1 ? "" : "s"} found · ` +
      `${payload.data === "live" ? "searched now" : "stored result"} · ` +
      `data read ${formatTimestamp(payload.readAt)}`
    );
    resultsCount.textContent = `${options.length} option${options.length === 1 ? "" : "s"}`;
    options.forEach((option) => results.append(createJourneyCard(option)));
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
  results.replaceChildren();
  resultsCount.textContent = "";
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
