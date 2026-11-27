const WHATSAPP_NUMBER = "27772714260";
const STORAGE_KEY = "veloura_order_state_v1";
const COOKIE_STORAGE_KEY = "veloura_cookie_consent_v1";
const COOKIE_MAX_AGE_SECONDS = 15552000;
const COOKIE_REVEAL_DELAY_MS = 450;
const VALID_CATEGORIES = new Set(["all", "new", "evening", "day"]);

const DELIVERY_OPTIONS = [
  { id: "paxi", label: "PEP Paxi (7-9 Days)", fee: 60 },
  { id: "courier", label: "Door-to-Door Courier", fee: 110 },
  { id: "pickup", label: "Local Boutique Pickup", fee: 0 }
];

const DRESSES = [
  {
    id: "vel-01",
    name: "Valencia Satin Midi",
    price: 890,
    categories: ["all", "new", "evening"],
    inStock: true,
    image: "assets/dress-valencia.jpg",
    sizes: ["XS", "S", "M", "L"],
    colours: ["Blush", "Obsidian"],
    length: "Midi",
    fabric: "Fluid Satin",
    stretch: "Low stretch",
    fitNote: "True to SA size; size up if fuller through bust or hips."
  },
  {
    id: "vel-02",
    name: "Sora Draped Slip Gown",
    price: 1150,
    categories: ["all", "evening"],
    inStock: true,
    image: "assets/dress-sora.jpg",
    sizes: ["S", "M", "L", "XL"],
    colours: ["Lavender Mist", "Sage"],
    length: "Maxi",
    fabric: "Bias Satin",
    stretch: "Slight bias give",
    fitNote: "Skims the body; adjustable straps help tailor bust placement."
  },
  {
    id: "vel-03",
    name: "Mireya Poplin Day Dress",
    price: 680,
    categories: ["all", "new", "day"],
    inStock: true,
    image: "assets/dress-mireya.jpg",
    sizes: ["XS", "S", "M", "L"],
    colours: ["Slate Blue", "Alabaster"],
    length: "Knee / Midi",
    fabric: "Crisp Poplin",
    stretch: "No stretch",
    fitNote: "Relaxed waist tie lets you cinch comfortably for daytime wear."
  },
  {
    id: "vel-04",
    name: "Kallia Ruched Cocktail Dress",
    price: 960,
    categories: ["all", "evening"],
    inStock: true,
    image: "assets/dress-kallia.jpg",
    sizes: ["S", "M", "L"],
    colours: ["Blush", "Obsidian"],
    length: "Midi",
    fabric: "Ruched Jersey",
    stretch: "Moderate stretch",
    fitNote: "Forgiving ruching through the midsection; structured shoulder line."
  }
];

const DRESS_BY_ID = new Map(DRESSES.map((dress) => [dress.id, dress]));
const DELIVERY_BY_ID = new Map(DELIVERY_OPTIONS.map((option) => [option.id, option]));

const state = {
  activeCategory: "all",
  selectedDressId: DRESSES[0].id,
  selectedSize: DRESSES[0].sizes[1],
  selectedColour: DRESSES[0].colours[0],
  deliveryId: DELIVERY_OPTIONS[0].id,
  customerName: "",
  deliveryNote: "",
  bag: []
};

const dom = {
  header: document.getElementById("siteHeader"),
  filterStrip: document.getElementById("filterStrip"),
  productGrid: document.getElementById("productGrid"),
  orderCount: document.getElementById("orderCount"),
  openDrawerBtn: document.getElementById("openOrderDrawer"),
  closeDrawerBtn: document.getElementById("closeOrderDrawer"),
  backdrop: document.getElementById("drawerBackdrop"),
  drawer: document.getElementById("orderDrawer"),
  drawerBody: document.getElementById("drawerBody"),
  floatingWhatsApp: document.getElementById("floatingWhatsApp"),
  currentYear: document.getElementById("currentYear")
};

const zarFormatter = new Intl.NumberFormat("en-ZA");

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatZar(amount) {
  return `R${zarFormatter.format(Number(amount) || 0)}`;
}

function persistState() {
  try {
    const payload = {
      deliveryId: state.deliveryId,
      customerName: state.customerName,
      deliveryNote: state.deliveryNote,
      bag: state.bag
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (_err) {}
}

function hydrateState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return;
    }
    const saved = JSON.parse(raw);
    if (saved.deliveryId && DELIVERY_BY_ID.has(saved.deliveryId)) {
      state.deliveryId = saved.deliveryId;
    }
    if (typeof saved.customerName === "string") {
      state.customerName = saved.customerName;
    }
    if (typeof saved.deliveryNote === "string") {
      state.deliveryNote = saved.deliveryNote;
    }
    if (Array.isArray(saved.bag)) {
      state.bag = saved.bag.filter(
        (item) => item && DRESS_BY_ID.has(item.id) && Number(item.qty) > 0
      );
    }
  } catch (_err) {}
}

function syncInitialCategoryFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const requested = params.get("category");
  if (requested && VALID_CATEGORIES.has(requested)) {
    state.activeCategory = requested;
  }
  if (dom.filterStrip) {
    dom.filterStrip.querySelectorAll(".filter-tab").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.category === state.activeCategory);
    });
  }
}

function getDressesByCategory(category) {
  if (category === "all") {
    return DRESSES;
  }
  return DRESSES.filter((dress) => dress.categories.includes(category));
}

function findDressById(dressId) {
  return DRESS_BY_ID.get(dressId) || DRESSES[0];
}

function getDeliveryOption(deliveryId) {
  return DELIVERY_BY_ID.get(deliveryId) || DELIVERY_OPTIONS[0];
}

function updateBagCounter() {
  if (dom.orderCount) {
    dom.orderCount.textContent = String(state.bag.length);
  }
}

function addCurrentSelectionToBag() {
  const dress = findDressById(state.selectedDressId);
  const existing = state.bag.find(
    (item) =>
      item.id === dress.id &&
      item.size === state.selectedSize &&
      item.colour === state.selectedColour
  );

  if (existing) {
    existing.qty = (existing.qty || 1) + 1;
  } else {
    state.bag.push({
      id: dress.id,
      name: dress.name,
      price: dress.price,
      size: state.selectedSize,
      colour: state.selectedColour,
      qty: 1
    });
  }

  persistState();
  updateBagCounter();
  renderDrawer();
}

function adjustBagItemQtyAt(index, delta) {
  if (index < 0 || index >= state.bag.length) {
    return;
  }
  const item = state.bag[index];
  const nextQty = (item.qty || 1) + delta;
  if (nextQty <= 0) {
    state.bag.splice(index, 1);
  } else {
    item.qty = nextQty;
  }

  persistState();
  updateBagCounter();
  renderDrawer();
}

function removeBagItemAt(index) {
  if (index < 0 || index >= state.bag.length) {
    return;
  }
  state.bag.splice(index, 1);
  persistState();
  updateBagCounter();
  renderDrawer();
}

function setDeliveryOption(deliveryId) {
  state.deliveryId = deliveryId;
  persistState();
  renderDrawer();
}

function syncWhatsAppLinkHref() {
  const waLink = document.getElementById("whatsappOrderLink");
  if (waLink) {
    waLink.href = buildWhatsAppOrderUrl();
  }
}

function setCustomerName(name) {
  state.customerName = String(name ?? "");
  persistState();
  syncWhatsAppLinkHref();
}

function setDeliveryNote(note) {
  state.deliveryNote = String(note ?? "");
  persistState();
  syncWhatsAppLinkHref();
}

function calculateOrderTotals() {
  const subtotal = state.bag.reduce(
    (sum, item) => sum + item.price * (item.qty || 1),
    0
  );
  const delivery = getDeliveryOption(state.deliveryId);
  const deliveryFee = state.bag.length > 0 ? delivery.fee : 0;
  return {
    subtotal,
    deliveryLabel: delivery.label,
    deliveryFee,
    total: subtotal + deliveryFee
  };
}

function buildWhatsAppOrderUrl() {
  const { subtotal, deliveryLabel, deliveryFee, total } = calculateOrderTotals();
  const trimmedName = state.customerName.trim();
  const trimmedNote = state.deliveryNote.trim();
  const lines = [
    "Hello Veloura Dress Boutique, I would like to place an order:",
    ""
  ];

  state.bag.forEach((item, index) => {
    const qty = item.qty || 1;
    const lineTotal = item.price * qty;
    lines.push(
      `${index + 1}. ${item.name} — Size ${item.size}, ${item.colour} ×${qty} (${formatZar(lineTotal)})`
    );
  });

  lines.push("");
  lines.push(`Subtotal: ${formatZar(subtotal)}`);
  lines.push(`Delivery (${deliveryLabel}): ${formatZar(deliveryFee)}`);
  lines.push(`Total: ${formatZar(total)}`);

  if (trimmedName) {
    lines.push(`Name: ${trimmedName}`);
  }
  if (trimmedNote) {
    lines.push(`Paxi / Delivery Note: ${trimmedNote}`);
  }

  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
}

function syncSelectionBounds(dress) {
  if (!dress.sizes.includes(state.selectedSize)) {
    state.selectedSize = dress.sizes[0];
  }
  if (!dress.colours.includes(state.selectedColour)) {
    state.selectedColour = dress.colours[0];
  }
}

function renderOptionPills(options, selectedValue, actionName, dataAttrName) {
  return options
    .map(
      (option) => `
      <button
        type="button"
        class="option-pill ${option === selectedValue ? "is-selected" : ""}"
        data-action="${actionName}"
        data-${dataAttrName}="${escapeHtml(option)}"
      >
        ${escapeHtml(option)}
      </button>
    `
    )
    .join("");
}

let gridFadeTimer = 0;

function renderDressCards() {
  if (!dom.productGrid) {
    return;
  }
  const previewLimit = Number(dom.productGrid.dataset.previewLimit) || 0;
  const filtered = getDressesByCategory(state.activeCategory);
  const items = previewLimit > 0 ? filtered.slice(0, previewLimit) : filtered;

  const html = items
    .map(
      (dress) => `
      <article class="product-card" data-dress-id="${escapeHtml(dress.id)}">
        <div class="product-media" data-action="configure-dress" data-dress-id="${escapeHtml(dress.id)}">
          ${dress.inStock ? '<span class="stock-badge">IN STOCK</span>' : ""}
          <img src="${escapeHtml(dress.image)}" alt="${escapeHtml(dress.name)}" loading="lazy" />
        </div>
        <div class="product-info">
          <div class="product-header">
            <h3 class="product-title">${escapeHtml(dress.name)}</h3>
            <span class="product-price">${formatZar(dress.price)}</span>
          </div>
          <p class="card-fit-summary">${escapeHtml(dress.length)} · ${escapeHtml(dress.stretch)}</p>
          <button
            type="button"
            class="card-select-btn"
            data-action="configure-dress"
            data-dress-id="${escapeHtml(dress.id)}"
          >
            SELECT SIZE &amp; ORDER
          </button>
        </div>
      </article>
    `
    )
    .join("");

  if (dom.productGrid.children.length === 0) {
    dom.productGrid.innerHTML = html;
    return;
  }

  let rendered = false;
  const finishRender = () => {
    if (rendered) {
      return;
    }
    rendered = true;
    clearTimeout(gridFadeTimer);
    dom.productGrid.removeEventListener("transitionend", finishRender);
    dom.productGrid.innerHTML = html;
    dom.productGrid.classList.remove("is-fading");
  };

  dom.productGrid.addEventListener("transitionend", finishRender, { once: true });
  gridFadeTimer = setTimeout(finishRender, 320);
  dom.productGrid.classList.add("is-fading");
}

function renderBagItems() {
  if (state.bag.length === 0) {
    return '<p class="bag-item-meta">Your bag is empty. Pick a dress, size, and colour above to add it.</p>';
  }

  return state.bag
    .map((item, idx) => {
      const qty = item.qty || 1;
      return `
        <div class="bag-item">
          <div>
            <h4 class="bag-item-title">${escapeHtml(item.name)}</h4>
            <p class="bag-item-meta">
              Qty ${qty} · Size ${escapeHtml(item.size)} · ${escapeHtml(item.colour)} · ${formatZar(item.price * qty)}
            </p>
          </div>
          <div class="bag-item-actions">
            <button
              type="button"
              class="qty-btn"
              data-action="dec-bag-item"
              data-bag-index="${idx}"
              aria-label="Decrease quantity"
            >
              −
            </button>
            <button
              type="button"
              class="qty-btn"
              data-action="inc-bag-item"
              data-bag-index="${idx}"
              aria-label="Increase quantity"
            >
              +
            </button>
            <button
              type="button"
              class="remove-item-btn"
              data-action="remove-bag-item"
              data-bag-index="${idx}"
            >
              Remove
            </button>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderDeliveryOptions() {
  return DELIVERY_OPTIONS.map(
    (option) =>
      `<option value="${escapeHtml(option.id)}" ${option.id === state.deliveryId ? "selected" : ""}>${escapeHtml(option.label)} — ${formatZar(option.fee)}</option>`
  ).join("");
}

function renderCustomerFields() {
  return `
    <div>
      <label for="customerNameInput" class="drawer-section-label">Your Name (Optional)</label>
      <input
        id="customerNameInput"
        type="text"
        class="customer-input"
        placeholder="e.g. Lerato"
        value="${escapeHtml(state.customerName)}"
      />
    </div>
    <div>
      <label for="deliveryNoteInput" class="drawer-section-label">Paxi Point, Suburb or Note (Optional)</label>
      <input
        id="deliveryNoteInput"
        type="text"
        class="customer-input"
        placeholder="e.g. Paxi code PX104 or Polokwane / JHB"
        value="${escapeHtml(state.deliveryNote)}"
      />
    </div>
  `;
}

function renderOrderSummary(totals) {
  const { subtotal, deliveryLabel, deliveryFee, total } = totals;
  return `
    <div class="summary-box">
      <div class="summary-row">
        <span>Items Subtotal</span>
        <span>${formatZar(subtotal)}</span>
      </div>
      <div class="summary-row">
        <span>${escapeHtml(deliveryLabel)}</span>
        <span>${formatZar(deliveryFee)}</span>
      </div>
      <div class="summary-row summary-total">
        <span>Estimated Total</span>
        <span>${formatZar(total)}</span>
      </div>
    </div>
    <p class="drawer-reassurance">
      Opens WhatsApp with your itemized order. Stock availability, Paxi/courier
      details, and payment instructions are confirmed directly on chat.
    </p>
  `;
}

function renderBagSection() {
  const totals = calculateOrderTotals();
  return `
    <div>
      <span class="drawer-section-label">Order Bag (${state.bag.length})</span>
      ${renderBagItems()}
    </div>
    <div>
      <label for="deliverySelect" class="drawer-section-label">Delivery Option</label>
      <select id="deliverySelect" class="delivery-select">
        ${renderDeliveryOptions()}
      </select>
    </div>
    ${renderCustomerFields()}
    ${renderOrderSummary(totals)}
    <a
      id="whatsappOrderLink"
      href="${escapeHtml(buildWhatsAppOrderUrl())}"
      target="_blank"
      rel="noopener noreferrer"
      class="solid-action-btn"
    >
      SEND ORDER ON WHATSAPP
    </a>
  `;
}

function renderDrawer() {
  if (!dom.drawerBody) {
    return;
  }
  const activeDress = findDressById(state.selectedDressId);
  syncSelectionBounds(activeDress);

  const sizePills = renderOptionPills(
    activeDress.sizes,
    state.selectedSize,
    "select-size",
    "size"
  );
  const colourPills = renderOptionPills(
    activeDress.colours,
    state.selectedColour,
    "select-colour",
    "colour"
  );

  dom.drawerBody.innerHTML = `
    <div class="drawer-preview">
      <img src="${escapeHtml(activeDress.image)}" alt="${escapeHtml(activeDress.name)}" />
      <div>
        <span class="drawer-section-label">Selected Dress</span>
        <h3 class="bag-item-title">${escapeHtml(activeDress.name)} — ${formatZar(activeDress.price)}</h3>
        <p class="drawer-spec-row">${escapeHtml(activeDress.fabric)} · ${escapeHtml(activeDress.length)} · ${escapeHtml(activeDress.stretch)}</p>
        <p class="drawer-fit-copy">${escapeHtml(activeDress.fitNote)}</p>
        <a href="sizing.html" class="drawer-helper-link">Full SA Size Chart &rarr;</a>
      </div>
    </div>
    <div>
      <span class="drawer-section-label">Select Size</span>
      <div class="option-group">${sizePills}</div>
    </div>
    <div>
      <span class="drawer-section-label">Select Colour</span>
      <div class="option-group">${colourPills}</div>
    </div>
    <button type="button" class="solid-action-btn" data-action="add-to-bag">
      ADD TO ORDER BAG
    </button>
    ${renderBagSection()}
  `;
}

function openDrawer(dressId) {
  if (dressId) {
    state.selectedDressId = dressId;
  }
  renderDrawer();
  if (dom.backdrop) {
    dom.backdrop.hidden = false;
  }
  if (dom.drawer) {
    dom.drawer.hidden = false;
  }
  if (dom.floatingWhatsApp) {
    dom.floatingWhatsApp.hidden = true;
  }
}

function closeDrawer() {
  if (dom.drawer) {
    dom.drawer.hidden = true;
  }
  if (dom.backdrop) {
    dom.backdrop.hidden = true;
  }
  if (dom.floatingWhatsApp) {
    dom.floatingWhatsApp.hidden = false;
  }
}

function syncDressesUrl() {
  if (!window.location.pathname.endsWith("dresses.html")) {
    return;
  }
  const url = new URL(window.location.href);
  if (state.activeCategory === "all") {
    url.search = "";
  } else {
    url.searchParams.set("category", state.activeCategory);
  }
  window.history.replaceState(null, "", url);
}

function applyCategoryFilter(category) {
  state.activeCategory = VALID_CATEGORIES.has(category) ? category : "all";
  if (dom.filterStrip) {
    dom.filterStrip.querySelectorAll(".filter-tab").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.category === state.activeCategory);
    });
  }
  renderDressCards();
  syncDressesUrl();
}

function handleCategoryClick(event) {
  const tab = event.target.closest(".filter-tab");
  if (!tab) {
    return;
  }
  applyCategoryFilter(tab.dataset.category || "all");
}

function handleDressesPageNavigation(event) {
  if (
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey ||
    event.defaultPrevented
  ) {
    return;
  }
  const anchor = event.target.closest("a[href]");
  if (!anchor) {
    return;
  }
  if (!window.location.pathname.endsWith("dresses.html")) {
    return;
  }
  const href = anchor.getAttribute("href");
  if (!href || href.startsWith("#")) {
    return;
  }
  let url;
  try {
    url = new URL(href, window.location.href);
  } catch (_err) {
    return;
  }
  if (!url.pathname.endsWith("dresses.html")) {
    return;
  }
  const category = url.searchParams.get("category");
  if (!VALID_CATEGORIES.has(category || "all")) {
    return;
  }
  event.preventDefault();
  applyCategoryFilter(category || "all");
}

function handleDocumentClick(event) {
  const trigger = event.target.closest("[data-action]");
  if (!trigger) {
    return;
  }

  const action = trigger.dataset.action;

  switch (action) {
    case "configure-dress":
      openDrawer(trigger.dataset.dressId);
      break;
    case "select-size":
      state.selectedSize = trigger.dataset.size;
      renderDrawer();
      break;
    case "select-colour":
      state.selectedColour = trigger.dataset.colour;
      renderDrawer();
      break;
    case "add-to-bag":
      addCurrentSelectionToBag();
      break;
    case "inc-bag-item":
      adjustBagItemQtyAt(Number(trigger.dataset.bagIndex), 1);
      break;
    case "dec-bag-item":
      adjustBagItemQtyAt(Number(trigger.dataset.bagIndex), -1);
      break;
    case "remove-bag-item":
      removeBagItemAt(Number(trigger.dataset.bagIndex));
      break;
    case "close-drawer":
      closeDrawer();
      break;
    default:
      break;
  }
}

function handleDocumentChange(event) {
  if (event.target && event.target.id === "deliverySelect") {
    setDeliveryOption(event.target.value);
  }
}

function handleDocumentInput(event) {
  if (!event.target) {
    return;
  }
  if (event.target.id === "customerNameInput") {
    setCustomerName(event.target.value);
  } else if (event.target.id === "deliveryNoteInput") {
    setDeliveryNote(event.target.value);
  }
}

function handleKeyDown(event) {
  if (event.key === "Escape" && dom.drawer && !dom.drawer.hidden) {
    closeDrawer();
  }
}

function setCopyrightYear() {
  if (dom.currentYear) {
    dom.currentYear.textContent = String(new Date().getFullYear());
  }
}

function syncHeaderScrollState() {
  if (!dom.header) {
    return;
  }
  dom.header.classList.toggle("is-scrolled", window.scrollY > 24);
}

function getSavedCookieConsent() {
  try {
    const raw = window.localStorage.getItem(COOKIE_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (_err) {}

  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${COOKIE_STORAGE_KEY}=`));
  if (!match) {
    return null;
  }
  try {
    return JSON.parse(decodeURIComponent(match.split("=")[1]));
  } catch (_err) {
    return null;
  }
}

function saveCookieConsent(prefs) {
  const payload = {
    essential: true,
    analytics: Boolean(prefs.analytics),
    marketing: Boolean(prefs.marketing),
    updatedAt: new Date().toISOString()
  };

  try {
    window.localStorage.setItem(COOKIE_STORAGE_KEY, JSON.stringify(payload));
  } catch (_err) {
    document.cookie = `${COOKIE_STORAGE_KEY}=${encodeURIComponent(JSON.stringify(payload))}; path=/; max-age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
  }

  window.dispatchEvent(
    new CustomEvent("veloura:cookie-consent-updated", { detail: payload })
  );
  return payload;
}

function mountCookieConsentUI() {
  if (document.getElementById("cookieBanner")) {
    return;
  }

  const markup = `
    <aside class="cookie-banner" id="cookieBanner" role="region" aria-label="Cookie consent" aria-hidden="true">
      <div class="cookie-banner__inner">
        <div class="cookie-banner__copy">
          <div class="cookie-banner__eyebrow">Privacy &amp; Cookies</div>
          <p class="cookie-banner__text">
            We use cookies to keep your shopping bag saved, measure site performance, and tailor your Veloura experience.
          </p>
        </div>
        <div class="cookie-banner__actions">
          <button type="button" class="cookie-btn cookie-btn--link" id="cookieManageBtn">Manage Preferences</button>
          <button type="button" class="cookie-btn cookie-btn--outline" id="cookieRejectBtn">Reject Non-Essential</button>
          <button type="button" class="cookie-btn cookie-btn--primary" id="cookieAcceptBtn">Accept All</button>
        </div>
      </div>
    </aside>

    <div class="cookie-modal" id="cookieModal" role="dialog" aria-modal="true" aria-labelledby="cookieModalTitle" aria-hidden="true">
      <div class="cookie-modal__dialog">
        <div class="cookie-modal__header">
          <h2 class="cookie-modal__title" id="cookieModalTitle">Cookie Preferences</h2>
          <button type="button" class="cookie-modal__close" id="cookieCloseModal" aria-label="Close preferences">&times;</button>
        </div>

        <div class="cookie-option">
          <div>
            <p class="cookie-option__title">Strictly Necessary</p>
            <p class="cookie-option__desc">Required for core site navigation, bag persistence, and security. Always active.</p>
          </div>
          <label class="cookie-switch" aria-label="Strictly necessary cookies always active">
            <input type="checkbox" checked disabled>
            <span class="cookie-switch__track"></span>
          </label>
        </div>

        <div class="cookie-option">
          <div>
            <p class="cookie-option__title">Performance &amp; Analytics</p>
            <p class="cookie-option__desc">Helps us understand which silhouettes and collections resonate most.</p>
          </div>
          <label class="cookie-switch" aria-label="Toggle performance and analytics cookies">
            <input type="checkbox" id="cookieAnalyticsToggle">
            <span class="cookie-switch__track"></span>
          </label>
        </div>

        <div class="cookie-option">
          <div>
            <p class="cookie-option__title">Personalised Styling &amp; Marketing</p>
            <p class="cookie-option__desc">Allows tailored lookbook highlights and new-drop notifications.</p>
          </div>
          <label class="cookie-switch" aria-label="Toggle personalised styling and marketing cookies">
            <input type="checkbox" id="cookieMarketingToggle">
            <span class="cookie-switch__track"></span>
          </label>
        </div>

        <div class="cookie-modal__footer">
          <button type="button" class="cookie-btn cookie-btn--outline" id="cookieSavePrefsBtn">Save Selection</button>
          <button type="button" class="cookie-btn cookie-btn--primary" id="cookieModalAcceptAllBtn">Accept All</button>
        </div>
      </div>
    </div>

    <button type="button" class="floating-cookie-btn" id="floatingCookieBtn" aria-label="Cookie settings" title="Cookie settings">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5Z" />
        <circle cx="8.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
        <circle cx="12.5" cy="15.5" r="1" fill="currentColor" stroke="none" />
        <circle cx="8.5" cy="15" r="0.8" fill="currentColor" stroke="none" />
      </svg>
    </button>
  `;

  document.body.insertAdjacentHTML("beforeend", markup);

  const banner = document.getElementById("cookieBanner");
  const modal = document.getElementById("cookieModal");
  const floatingTrigger = document.getElementById("floatingCookieBtn");
  const analyticsToggle = document.getElementById("cookieAnalyticsToggle");
  const marketingToggle = document.getElementById("cookieMarketingToggle");
  const closeModalBtn = document.getElementById("cookieCloseModal");
  let previouslyFocused = null;

  function showBanner() {
    banner.classList.add("is-visible");
    banner.setAttribute("aria-hidden", "false");
    floatingTrigger.classList.remove("is-visible");
  }

  function hideBanner() {
    banner.classList.remove("is-visible");
    banner.setAttribute("aria-hidden", "true");
    floatingTrigger.classList.add("is-visible");
  }

  function openModal() {
    previouslyFocused = document.activeElement;
    const current = getSavedCookieConsent();
    analyticsToggle.checked = current ? current.analytics : true;
    marketingToggle.checked = current ? current.marketing : false;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    closeModalBtn.focus();
  }

  function closeModal() {
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    if (previouslyFocused && typeof previouslyFocused.focus === "function") {
      previouslyFocused.focus();
    }
  }

  window.openVelouraCookieSettings = openModal;

  document.getElementById("cookieAcceptBtn").addEventListener("click", () => {
    saveCookieConsent({ analytics: true, marketing: true });
    hideBanner();
  });

  document.getElementById("cookieRejectBtn").addEventListener("click", () => {
    saveCookieConsent({ analytics: false, marketing: false });
    hideBanner();
  });

  document.getElementById("cookieManageBtn").addEventListener("click", openModal);
  floatingTrigger.addEventListener("click", openModal);
  closeModalBtn.addEventListener("click", closeModal);

  document.getElementById("cookieSavePrefsBtn").addEventListener("click", () => {
    saveCookieConsent({
      analytics: analyticsToggle.checked,
      marketing: marketingToggle.checked
    });
    closeModal();
    hideBanner();
  });

  document.getElementById("cookieModalAcceptAllBtn").addEventListener("click", () => {
    saveCookieConsent({ analytics: true, marketing: true });
    closeModal();
    hideBanner();
  });

  modal.addEventListener("click", (e) => {
    if (e.target === modal) {
      closeModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.classList.contains("is-open")) {
      closeModal();
    }
  });

  if (!getSavedCookieConsent()) {
    requestAnimationFrame(() => {
      setTimeout(showBanner, COOKIE_REVEAL_DELAY_MS);
    });
  } else {
    floatingTrigger.classList.add("is-visible");
  }
}

function init() {
  hydrateState();
  syncInitialCategoryFromUrl();
  setCopyrightYear();
  renderDressCards();
  updateBagCounter();
  mountCookieConsentUI();

  if (dom.filterStrip) {
    dom.filterStrip.addEventListener("click", handleCategoryClick);
  }
  if (dom.openDrawerBtn) {
    dom.openDrawerBtn.addEventListener("click", () => openDrawer());
  }
  if (dom.closeDrawerBtn) {
    dom.closeDrawerBtn.addEventListener("click", closeDrawer);
  }

  document.addEventListener("click", handleDocumentClick);
  document.addEventListener("click", handleDressesPageNavigation);
  document.addEventListener("change", handleDocumentChange);
  document.addEventListener("input", handleDocumentInput);
  document.addEventListener("keydown", handleKeyDown);
  window.addEventListener("scroll", syncHeaderScrollState, { passive: true });
}

document.addEventListener("DOMContentLoaded", init);