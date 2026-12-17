'use strict';

const THEME_STORAGE_KEY = 'techshop_theme';
const CART_STORAGE_KEY = 'techshop_cart';
const FAVORITES_STORAGE_KEY = 'techshop_favorites';
const DRAFT_ORDER_KEY = 'techshop_order_draft';

let globalStoreProducts = [];
let allProducts = [];
let cart = [];
let favoriteProductIds = [];
let latestOrderDto = null;

const localProducts = [
    { id: 1, title: 'Смартфон Samsung Galaxy', price: 599.99, category: 'electronics', rating: { rate: 4.5, count: 120 }, image: 'https://placehold.co/300x200?text=Samsung' },
    { id: 2, title: 'Ноутбук Lenovo', price: 899.99, category: 'electronics', rating: { rate: 4.7, count: 85 }, image: 'https://placehold.co/300x200?text=Lenovo' },
    { id: 3, title: 'Навушники Sony', price: 149.99, category: 'electronics', rating: { rate: 4.2, count: 200 }, image: 'https://placehold.co/300x200?text=Sony' },
    { id: 4, title: 'Мишка Logitech', price: 49.99, category: 'electronics', rating: { rate: 4.8, count: 310 }, image: 'https://placehold.co/300x200?text=Logitech' },
    { id: 5, title: 'Клавіатура HyperX', price: 89.99, category: 'electronics', rating: { rate: 4.6, count: 150 }, image: 'https://placehold.co/300x200?text=HyperX' },
    { id: 6, title: 'Монітор LG', price: 299.99, category: 'electronics', rating: { rate: 4.4, count: 95 }, image: 'https://placehold.co/300x200?text=LG' },
    { id: 7, title: 'Планшет Apple iPad', price: 699.99, category: 'electronics', rating: { rate: 4.9, count: 430 }, image: 'https://placehold.co/300x200?text=iPad' },
    { id: 8, title: 'Вебкамера Logitech', price: 79.99, category: 'electronics', rating: { rate: 4.3, count: 75 }, image: 'https://placehold.co/300x200?text=Webcam' }
];

const productsGrid = document.querySelector('.products-grid');
const cartButton = document.querySelector('.btn-cart');
const cartOverlay = document.getElementById('cartOverlay');
const closeBtn = document.getElementById('closeCartBtn');
const cartItemsContainer = document.getElementById('cartItemsContainer');
const cartTotalSum = document.getElementById('cartTotalSum');
const favoritesZone = document.getElementById('favoritesZone');
const searchInput = document.getElementById('searchInput');
const searchResultCount = document.getElementById('searchResultCount');
const orderForm = document.getElementById('checkoutOrderForm');
const themeToggleBtn = document.getElementById('themeToggleBtn');
const dtoPreview = document.getElementById('dtoPreview');
const copyDtoBtn = document.getElementById('copyDtoBtn');
const discountInfo = document.getElementById('discountInfo');
const promoSwiperEl = document.getElementById('promoSwiper');

const categorySelect = document.getElementById('categorySelect');
const sortSelect = document.getElementById('sortSelect');
const resetFiltersBtn = document.getElementById('resetFiltersBtn');
const shareLinkBtn = document.getElementById('shareLinkBtn');
const paginationContainer = document.getElementById('pagination');
const catalogInfo = document.getElementById('catalogInfo');

const CATALOG_DEFAULTS = Object.freeze({
    q: '',
    category: 'all',
    sort: 'default',
    page: 1
});

const ALLOWED_SORTS = ['default', 'price_asc', 'price_desc', 'title_asc', 'rating_desc'];
const PRODUCTS_PER_PAGE = 6;
const MAX_QUERY_LENGTH = 50;

let catalogState = { ...CATALOG_DEFAULTS };

function notifyUser(message, type = 'info') {
    if (window.UIPlugins && typeof window.UIPlugins.showToast === 'function') {
        window.UIPlugins.showToast(message, type);
    } else {
        console.log(`[${type}]: ${message}`);
    }
}

function syncUI(refreshAos = false) {
    if (window.UIPlugins && typeof window.UIPlugins.refreshIcons === 'function') {
        window.UIPlugins.refreshIcons();
    }
    if (refreshAos && window.UIPlugins && typeof window.UIPlugins.refreshScrollAnimations === 'function') {
        window.UIPlugins.refreshScrollAnimations();
    }
}

function readStorage(storage, key, fallback) {
    try {
        const value = storage.getItem(key);
        return value === null ? fallback : JSON.parse(value);
    } catch (error) {
        console.error(`Помилка читання ${key}:`, error);
        return fallback;
    }
}

function writeStorage(storage, key, value) {
    try {
        storage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        console.error(`Помилка збереження ${key}:`, error);
        return false;
    }
}

function applyTheme(theme) {
    const selectedTheme = theme === 'dark' ? 'dark' : 'light';
    document.body.classList.toggle('dark-theme', selectedTheme === 'dark');

    if (themeToggleBtn) {
        const icon = themeToggleBtn.querySelector('[data-lucide]');
        const text = themeToggleBtn.querySelector('.theme-text');

        if (icon) {
            icon.setAttribute('data-lucide', selectedTheme === 'dark' ? 'sun' : 'moon');
        }
        if (text) text.textContent = selectedTheme === 'dark' ? 'Світла тема' : 'Темна тема';
    }

    syncUI(false);
}

function initTheme() {
    let savedTheme;
    try {
        savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    } catch (error) {
        savedTheme = null;
    }

    if (savedTheme !== 'dark' && savedTheme !== 'light') {
        savedTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }

    applyTheme(savedTheme);
}

if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
        const newTheme = document.body.classList.contains('dark-theme') ? 'light' : 'dark';
        applyTheme(newTheme);
        try {
            localStorage.setItem(THEME_STORAGE_KEY, newTheme);
        } catch (error) {
            console.error('Помилка збереження теми:', error);
        }
    });
}

function loadCartFromStorage() {
    const savedCart = readStorage(localStorage, CART_STORAGE_KEY, []);
    if (!Array.isArray(savedCart)) return [];

    return savedCart.filter(item =>
        item &&
        Number.isFinite(Number(item.id)) &&
        Number.isFinite(Number(item.price)) &&
        Number.isFinite(Number(item.quantity)) &&
        Number(item.quantity) > 0
    ).map(item => ({
        ...item,
        id: Number(item.id),
        title: String(item.title || item.name || 'Товар'),
        name: String(item.name || item.title || 'Товар'),
        price: Number(item.price),
        image: String(item.image || ''),
        quantity: Math.floor(Number(item.quantity))
    }));
}

function saveCartToStorage() {
    return writeStorage(localStorage, CART_STORAGE_KEY, cart);
}

function loadFavoritesFromStorage() {
    const savedFavorites = readStorage(localStorage, FAVORITES_STORAGE_KEY, []);
    if (!Array.isArray(savedFavorites)) return [];

    return [...new Set(
        savedFavorites.map(Number).filter(id => Number.isFinite(id) && id > 0)
    )];
}

function saveFavoritesToStorage() {
    return writeStorage(localStorage, FAVORITES_STORAGE_KEY, favoriteProductIds);
}

function calculateTotal(itemsSource = cart) {
    const safeItems = window.OrderService
        ? window.OrderService.sanitizeCartItems(window.OrderService.deepClone(itemsSource))
        : itemsSource;

    return safeItems.reduce(
        (total, item) => total + Number(item.price) * item.quantity,
        0
    );
}

function getFormOrderPayload() {
    const formData = orderForm ? new FormData(orderForm) : null;

    return {
        customer: {
            fullName: String(formData?.get('clientName') ?? document.getElementById('clientName')?.value ?? ''),
            phone: String(formData?.get('clientPhone') ?? document.getElementById('clientPhone')?.value ?? ''),
            email: String(formData?.get('clientEmail') ?? document.getElementById('clientEmail')?.value ?? '')
        },
        cartItems: window.OrderService ? window.OrderService.deepClone(cart) : [...cart],
        promoCode: String(formData?.get('orderPromo') ?? document.getElementById('orderPromo')?.value ?? ''),
        delivery: {
            method: String(formData?.get('deliveryMethod') ?? document.getElementById('deliveryMethod')?.value ?? 'pickup'),
            address: String(formData?.get('deliveryAddress') ?? document.getElementById('deliveryAddress')?.value ?? '')
        },
        payment: {
            method: String(formData?.get('paymentMethod') ?? document.getElementById('paymentMethod')?.value ?? 'card')
        }
    };
}

function updateDtoPreview() {
    if (!window.OrderService) return;

    const dto = window.OrderService.buildOrderDto(getFormOrderPayload());
    latestOrderDto = dto;

    if (discountInfo) {
        if (dto.discount_amount > 0) {
            discountInfo.textContent = `Знижка за промокодом (${dto.promo_code}): -$${dto.discount_amount.toFixed(2)}. До сплати: $${dto.total_amount.toFixed(2)}`;
        } else {
            discountInfo.textContent = '';
        }
    }

    if (dtoPreview) {
        dtoPreview.textContent = JSON.stringify(dto, null, 2);
    }
}

function updateCartSummary() {
    const snapshot = window.OrderService ? window.OrderService.deepClone(cart) : [...cart];
    const totalItems = snapshot.reduce((total, item) => total + item.quantity, 0);
    const counter = document.querySelector('.cart-counter');

    if (counter) counter.textContent = totalItems;
    if (cartTotalSum) cartTotalSum.textContent = calculateTotal(snapshot).toFixed(2);
    updateDtoPreview();
}

function renderCartItems() {
    if (!cartItemsContainer) return;

    if (cart.length === 0) {
        cartItemsContainer.innerHTML = '<p>Кошик порожній.</p>';
        syncUI(false);
        return;
    }

    cartItemsContainer.replaceChildren();

    cart.forEach(item => {
        const row = document.createElement('div');
        row.className = 'cart-item';

        const img = document.createElement('img');
        img.src = item.image;
        img.alt = item.title;

        const info = document.createElement('div');
        info.className = 'cart-item-info';

        const title = document.createElement('h4');
        title.textContent = item.title;

        const price = document.createElement('div');
        price.className = 'cart-item-price';
        price.textContent = `$${Number(item.price).toFixed(2)}`;

        info.append(title, price);

        const controls = document.createElement('div');
        controls.className = 'cart-item-controls';

        const decreaseBtn = document.createElement('button');
        decreaseBtn.className = 'quantity-btn';
        decreaseBtn.dataset.action = 'decrease';
        decreaseBtn.dataset.id = item.id;
        decreaseBtn.type = 'button';
        decreaseBtn.textContent = '−';

        const quantity = document.createElement('span');
        quantity.className = 'quantity';
        quantity.textContent = item.quantity;

        const increaseBtn = document.createElement('button');
        increaseBtn.className = 'quantity-btn';
        increaseBtn.dataset.action = 'increase';
        increaseBtn.dataset.id = item.id;
        increaseBtn.type = 'button';
        increaseBtn.textContent = '+';

        controls.append(decreaseBtn, quantity, increaseBtn);
        row.append(img, info, controls);
        cartItemsContainer.appendChild(row);
    });

    syncUI(false);
}

function updateUI() {
    updateCartSummary();
    renderCartItems();
}

function addToCart(product) {
    if (!product) {
        notifyUser('Не вдалося додати товар до кошика', 'error');
        return;
    }

    const existingItem = cart.find(item => Number(item.id) === Number(product.id));

    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        cart.push({
            id: Number(product.id),
            title: String(product.title || product.name || 'Товар'),
            name: String(product.name || product.title || 'Товар'),
            price: Number(product.price),
            image: String(product.image || ''),
            quantity: 1
        });
    }

    saveCartToStorage();
    updateUI();
    notifyUser(`«${product.title}» додано до кошика`, 'success');
}

function increaseQuantity(productId) {
    const item = cart.find(item => Number(item.id) === Number(productId));
    if (!item) return;

    item.quantity += 1;
    saveCartToStorage();
    updateUI();
}

function decreaseQuantity(productId) {
    const item = cart.find(item => Number(item.id) === Number(productId));
    if (!item) return;

    item.quantity -= 1;
    cart = cart.filter(cartItem => cartItem.quantity > 0);

    saveCartToStorage();
    updateUI();
}

function clearCart() {
    cart = [];
    saveCartToStorage();
    updateUI();
}

function renderProducts(products) {
    if (!productsGrid) return;

    if (!products || products.length === 0) {
        productsGrid.innerHTML = '<p class="no-products">Товарів не знайдено</p>';
        syncUI(true);
        return;
    }

    productsGrid.replaceChildren();

    products.forEach((product, index) => {
        const card = document.createElement('article');
        card.className = 'product-card';
        card.draggable = true;
        card.dataset.id = product.id;
        card.setAttribute('data-aos', 'fade-up');
        card.setAttribute('data-aos-delay', String(Math.min(index * 60, 300)));

        const img = document.createElement('img');
        img.src = product.image;
        img.alt = product.title;
        img.draggable = false;

        const title = document.createElement('h3');
        title.textContent = product.title;

        const price = document.createElement('p');
        price.className = 'product-price';
        price.textContent = `$${Number(product.price).toFixed(2)}`;

        const button = document.createElement('button');
        button.className = 'btn btn-buy';
        button.dataset.id = product.id;
        button.type = 'button';

        const icon = document.createElement('i');
        icon.setAttribute('data-lucide', 'shopping-bag');
        icon.className = 'ui-icon';

        const label = document.createElement('span');
        label.textContent = 'Купити';

        button.append(icon, label);
        card.append(img, title, price, button);
        productsGrid.appendChild(card);
    });

    syncUI(true);
}

function readStateFromURL() {
    const params = new URLSearchParams(window.location.search);
    const q = (params.get('q') || '').trim().slice(0, MAX_QUERY_LENGTH);
    const category = params.get('category') || CATALOG_DEFAULTS.category;
    const rawSort = params.get('sort');
    const sort = ALLOWED_SORTS.includes(rawSort) ? rawSort : CATALOG_DEFAULTS.sort;
    const rawPage = Number.parseInt(params.get('page'), 10);
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : CATALOG_DEFAULTS.page;

    return { q, category, sort, page };
}

function getAvailableCategories(products) {
    return [...new Set(products.map(product => product.category))];
}

function validateCategory(category) {
    const categories = getAvailableCategories(allProducts);
    return categories.includes(category) ? category : CATALOG_DEFAULTS.category;
}

function buildCatalogURL(state) {
    const url = new URL(window.location.href);
    const params = new URLSearchParams();

    if (state.q) params.set('q', state.q);
    if (state.category !== CATALOG_DEFAULTS.category) params.set('category', state.category);
    if (state.sort !== CATALOG_DEFAULTS.sort) params.set('sort', state.sort);
    if (state.page !== CATALOG_DEFAULTS.page) params.set('page', String(state.page));

    url.search = params.toString();
    return url;
}

function syncURL(mode = 'push') {
    const newURL = buildCatalogURL(catalogState);
    if (newURL.href === window.location.href) return;

    const stateSnapshot = { ...catalogState };

    if (mode === 'replace') {
        history.replaceState(stateSnapshot, '', newURL);
    } else {
        history.pushState(stateSnapshot, '', newURL);
    }
}

function filterProducts(products, { q, category }) {
    const normalizedQuery = q.toLowerCase();

    return products.filter(product => {
        const matchesQuery = product.title.toLowerCase().includes(normalizedQuery);
        const matchesCategory = category === 'all' || product.category === category;
        return matchesQuery && matchesCategory;
    });
}

function sortProducts(products, sort) {
    const sorted = [...products];

    switch (sort) {
        case 'price_asc':
            return sorted.sort((a, b) => a.price - b.price);
        case 'price_desc':
            return sorted.sort((a, b) => b.price - a.price);
        case 'title_asc':
            return sorted.sort((a, b) => a.title.localeCompare(b.title));
        case 'rating_desc':
            return sorted.sort((a, b) => (b.rating?.rate ?? 0) - (a.rating?.rate ?? 0));
        default:
            return sorted;
    }
}

function paginateProducts(products, page, perPage) {
    const totalItems = products.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
    const currentPage = Math.min(Math.max(page, 1), totalPages);
    const startIndex = (currentPage - 1) * perPage;
    const endIndex = startIndex + perPage;

    return {
        items: products.slice(startIndex, endIndex),
        totalItems,
        totalPages,
        currentPage,
        startIndex
    };
}

function updateCatalog(historyMode = null) {
    const filtered = filterProducts(allProducts, catalogState);
    const sorted = sortProducts(filtered, catalogState.sort);
    const { items, totalItems, totalPages, currentPage, startIndex } =
        paginateProducts(sorted, catalogState.page, PRODUCTS_PER_PAGE);

    if (currentPage !== catalogState.page) {
        catalogState.page = currentPage;
        historyMode = historyMode || 'replace';
    }

    renderProducts(items);
    renderPagination(currentPage, totalPages);
    renderCatalogInfo(totalItems, startIndex, items.length);

    if (historyMode) {
        syncURL(historyMode);
    }
}

function renderCatalogInfo(totalItems, startIndex, shownCount) {
    if (!catalogInfo) return;

    if (totalItems === 0) {
        catalogInfo.textContent = catalogState.q
            ? `За запитом «${catalogState.q}» нічого не знайдено`
            : 'У цій категорії поки немає товарів';
        if (searchResultCount) searchResultCount.textContent = 'Знайдено товарів: 0';
        return;
    }

    const from = startIndex + 1;
    const to = startIndex + shownCount;
    catalogInfo.textContent = `Показано ${from}–${to} з ${totalItems} товарів`;
    if (searchResultCount) {
        searchResultCount.textContent = catalogState.q ? `Знайдено товарів: ${totalItems}` : '';
    }
}

function renderPagination(currentPage, totalPages) {
    if (!paginationContainer) return;

    if (totalPages <= 1) {
        paginationContainer.innerHTML = '';
        return;
    }

    const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1);

    paginationContainer.innerHTML = `
        <button class="page-btn" data-page="${currentPage - 1}"
          ${currentPage === 1 ? 'disabled' : ''} aria-label="Попередня сторінка">‹</button>

        ${pageNumbers.map(number => `
          <button class="page-btn ${number === currentPage ? 'is-active' : ''}"
            data-page="${number}"
            ${number === currentPage ? 'aria-current="page"' : ''}>${number}</button>
        `).join('')}

        <button class="page-btn" data-page="${currentPage + 1}"
          ${currentPage === totalPages ? 'disabled' : ''} aria-label="Наступна сторінка">›</button>
    `;
}

if (paginationContainer) {
    paginationContainer.addEventListener('click', (event) => {
        const button = event.target.closest('.page-btn');
        if (!button || button.disabled) return;

        const targetPage = Number(button.dataset.page);
        if (targetPage === catalogState.page) return;

        catalogState.page = targetPage;
        updateCatalog('push');

        document.querySelector('.catalog-toolbar')?.scrollIntoView({ behavior: 'smooth' });
    });
}

function populateCategorySelect(products) {
    if (!categorySelect) return;

    const categories = getAvailableCategories(products);
    categorySelect.innerHTML = '<option value="all">Усі категорії</option>';

    categories.forEach(category => {
        const option = document.createElement('option');
        option.value = category;
        option.textContent = category.charAt(0).toUpperCase() + category.slice(1);
        categorySelect.append(option);
    });
}

function applyStateToControls() {
    if (searchInput) searchInput.value = catalogState.q;
    if (categorySelect) categorySelect.value = catalogState.category;
    if (sortSelect) sortSelect.value = catalogState.sort;
}

function debounce(callback, delay = 300) {
    let timerId = null;
    return (...args) => {
        clearTimeout(timerId);
        timerId = setTimeout(() => callback(...args), delay);
    };
}

if (searchInput) {
    const handleSearch = debounce((value) => {
        catalogState.q = value.trim().slice(0, MAX_QUERY_LENGTH);
        catalogState.page = 1;
        updateCatalog('replace');
    }, 300);

    searchInput.addEventListener('input', (event) => handleSearch(event.target.value));
}

if (categorySelect) {
    categorySelect.addEventListener('change', (event) => {
        catalogState.category = event.target.value;
        catalogState.page = 1;
        updateCatalog('push');
    });
}

if (sortSelect) {
    sortSelect.addEventListener('change', (event) => {
        catalogState.sort = event.target.value;
        catalogState.page = 1;
        updateCatalog('push');
    });
}

if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener('click', () => {
        catalogState = { ...CATALOG_DEFAULTS };
        applyStateToControls();
        updateCatalog('push');
        notifyUser('Фільтри скинуто', 'info');
    });
}

if (shareLinkBtn) {
    shareLinkBtn.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            notifyUser('Посилання скопійовано в буфер обміну', 'info');
        } catch (error) {
            console.error('Не вдалося скопіювати посилання:', error);
            notifyUser('Не вдалося скопіювати посилання', 'error');
        }
    });
}

window.addEventListener('popstate', () => {
    catalogState = readStateFromURL();
    catalogState.category = validateCategory(catalogState.category);

    applyStateToControls();
    updateCatalog();
});

function renderFavoritesZone() {
    if (!favoritesZone) return;

    const heading = document.createElement('h2');
    const heartIcon = document.createElement('i');
    heartIcon.setAttribute('data-lucide', 'heart');
    heartIcon.className = 'ui-icon';
    const headingText = document.createElement('span');
    headingText.textContent = 'Улюблені товари';
    heading.append(heartIcon, headingText);

    const products = globalStoreProducts.filter(product =>
        favoriteProductIds.includes(Number(product.id))
    );

    favoritesZone.replaceChildren(heading);

    if (products.length === 0) {
        const empty = document.createElement('p');
        empty.textContent = 'Перетягніть сюди товари, щоб додати їх в улюблене';
        favoritesZone.appendChild(empty);
        syncUI(false);
        return;
    }

    products.forEach(product => {
        const item = document.createElement('div');
        item.className = 'fav-item';
        item.dataset.favoriteId = product.id;

        const name = document.createElement('span');
        name.textContent = product.title;

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'btn-remove-fav';
        removeBtn.dataset.id = product.id;
        removeBtn.setAttribute('aria-label', 'Видалити з улюбленого');

        const trashIcon = document.createElement('i');
        trashIcon.setAttribute('data-lucide', 'trash-2');
        trashIcon.className = 'ui-icon';
        removeBtn.appendChild(trashIcon);

        item.append(name, removeBtn);
        favoritesZone.appendChild(item);
    });

    syncUI(false);
}

function addToFavorites(productId) {
    const id = Number(productId);
    const product = globalStoreProducts.find(item => Number(item.id) === id);

    if (!product) return;
    if (favoriteProductIds.includes(id)) {
        notifyUser(`«${product.title}» уже в улюбленому`, 'info');
        return;
    }

    favoriteProductIds.push(id);
    saveFavoritesToStorage();
    renderFavoritesZone();
    notifyUser(`«${product.title}» додано до улюбленого`, 'success');
}

function removeFromFavorites(productId) {
    const id = Number(productId);

    favoriteProductIds = favoriteProductIds.filter(favoriteId => favoriteId !== id);
    saveFavoritesToStorage();
    renderFavoritesZone();
    notifyUser('Товар видалено з улюбленого', 'info');
}

if (promoSwiperEl) {
    promoSwiperEl.addEventListener('click', event => {
        const button = event.target.closest('.promo-action-btn');
        if (!button) return;

        const productId = Number(button.dataset.productId);
        const product = allProducts.find(item => Number(item.id) === productId);
        if (product) {
            addToCart(product);
        } else {
            notifyUser('Акційний товар не знайдено', 'error');
        }
    });
}

if (productsGrid) {
    productsGrid.addEventListener('click', event => {
        const button = event.target.closest('.btn-buy');
        if (!button) return;

        const product = globalStoreProducts.find(
            item => Number(item.id) === Number(button.dataset.id)
        );

        if (product) addToCart(product);
    });

    productsGrid.addEventListener('dragstart', event => {
        const card = event.target.closest('.product-card');
        if (!card || !event.dataTransfer) return;

        event.dataTransfer.setData('text/plain', card.dataset.id);
        event.dataTransfer.effectAllowed = 'move';
        card.classList.add('dragging');
    });

    productsGrid.addEventListener('dragend', event => {
        const card = event.target.closest('.product-card');
        if (card) card.classList.remove('dragging');
    });
}

if (favoritesZone) {
    favoritesZone.addEventListener('dragover', event => {
        event.preventDefault();
        favoritesZone.classList.add('drag-over');

        if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    });

    favoritesZone.addEventListener('dragleave', () => {
        favoritesZone.classList.remove('drag-over');
    });

    favoritesZone.addEventListener('drop', event => {
        event.preventDefault();
        favoritesZone.classList.remove('drag-over');

        const productId = Number(event.dataTransfer.getData('text/plain'));
        if (productId) addToFavorites(productId);
    });

    favoritesZone.addEventListener('click', event => {
        const button = event.target.closest('.btn-remove-fav');
        if (button) removeFromFavorites(button.dataset.id);
    });
}

if (cartItemsContainer) {
    cartItemsContainer.addEventListener('click', event => {
        const button = event.target.closest('.quantity-btn');
        if (!button) return;

        const productId = Number(button.dataset.id);

        if (button.dataset.action === 'increase') increaseQuantity(productId);
        if (button.dataset.action === 'decrease') decreaseQuantity(productId);
    });
}

function openCartModal() {
    updateUI();
    if (cartOverlay) cartOverlay.classList.remove('hidden');
    syncUI(false);
}

function closeCartModal() {
    if (cartOverlay) cartOverlay.classList.add('hidden');
}

if (cartButton) cartButton.addEventListener('click', openCartModal);
if (closeBtn) closeBtn.addEventListener('click', closeCartModal);

if (cartOverlay) {
    cartOverlay.addEventListener('click', event => {
        if (event.target === cartOverlay) closeCartModal();
    });
}

function validateCheckoutForm(name, phone, email) {
    let isValid = true;

    const nameError = document.getElementById('nameError');
    const phoneError = document.getElementById('phoneError');
    const emailError = document.getElementById('emailError');

    if (nameError) nameError.textContent = '';
    if (phoneError) phoneError.textContent = '';
    if (emailError) emailError.textContent = '';

    const words = name.split(' ').filter(Boolean);

    if (words.length < 2 || name.length < 5) {
        if (nameError) {
            nameError.textContent = 'Введіть повне ім’я та прізвище (щонайменше 2 слова).';
        }
        isValid = false;
    }

    if (!/^\+380\d{9}$/.test(phone)) {
        if (phoneError) {
            phoneError.textContent = 'Введіть коректний номер у форматі +380XXXXXXXXX.';
        }
        isValid = false;
    }

    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) {
        if (emailError) {
            emailError.textContent = 'Введіть дійсну поштову адресу.';
        }
        isValid = false;
    }

    return isValid;
}

function saveOrderFormDraft() {
    if (!orderForm) return;

    const draft = {
        clientName: document.getElementById('clientName')?.value || '',
        clientPhone: document.getElementById('clientPhone')?.value || '',
        clientEmail: document.getElementById('clientEmail')?.value || '',
        deliveryMethod: document.getElementById('deliveryMethod')?.value || 'pickup',
        deliveryAddress: document.getElementById('deliveryAddress')?.value || '',
        paymentMethod: document.getElementById('paymentMethod')?.value || 'card',
        orderPromo: document.getElementById('orderPromo')?.value || ''
    };

    writeStorage(sessionStorage, DRAFT_ORDER_KEY, draft);
}

function restoreOrderFormDraft() {
    if (!orderForm) return;

    const draft = readStorage(sessionStorage, DRAFT_ORDER_KEY, {});

    if (!draft || typeof draft !== 'object' || Array.isArray(draft)) return;

    ['clientName', 'clientPhone', 'clientEmail', 'deliveryMethod', 'deliveryAddress', 'paymentMethod', 'orderPromo'].forEach(id => {
        const field = document.getElementById(id);

        if (field && typeof draft[id] === 'string') {
            field.value = draft[id];
        }
    });
}

function clearOrderFormDraft() {
    try {
        sessionStorage.removeItem(DRAFT_ORDER_KEY);
    } catch (error) {
        console.error('Помилка очищення чернетки:', error);
    }
}

function simulateServerResponse(dto) {
    return {
        status: 'created',
        order_id: `ORD-${Date.now().toString().slice(-6)}`,
        message: 'Замовлення успішно прийнято сервером',
        data: {
            total_amount: dto.total_amount
        }
    };
}

function completeCheckoutProcess(name, phone, email, promo, deliveryMethod, deliveryAddress, paymentMethod) {
    if (cart.length === 0) {
        notifyUser('Ваш кошик порожній! Спочатку додайте товари до кошика.', 'error');
        return;
    }

    try {
        const dto = window.OrderService.buildOrderDto({
            customer: { fullName: name, phone, email },
            cartItems: cart,
            promoCode: promo,
            delivery: { method: deliveryMethod, address: deliveryAddress },
            payment: { method: paymentMethod }
        });

        latestOrderDto = dto;
        if (dtoPreview) {
            dtoPreview.textContent = JSON.stringify(dto, null, 2);
        }

        const parsedServer = window.OrderService.parseServerResponse(simulateServerResponse(dto));
        const displayTotal = parsedServer.serverTotal ?? dto.total_amount;

        const orderMessage = document.getElementById('orderMessage');
        const orderResult = document.getElementById('orderResult');

        const confirmationText =
            `Дякуємо, ${dto.customer.full_name}! Замовлення #${parsedServer.orderId} на суму $${Number(displayTotal).toFixed(2)} прийнято (${parsedServer.message}).`;

        if (orderMessage) {
            orderMessage.textContent = confirmationText;
        }

        if (orderResult) {
            orderResult.textContent = JSON.stringify({ dto, server_response: parsedServer }, null, 2);
            orderResult.classList.remove('hidden');
        }

        notifyUser(confirmationText, 'success');

        cart = [];
        saveCartToStorage();
        updateUI();

        if (orderForm) orderForm.reset();

        clearOrderFormDraft();
    } catch (error) {
        console.error('Помилка оформлення замовлення:', error);
        notifyUser(error?.message || 'Сталася помилка при оформленні замовлення', 'error');
    }
}

if (copyDtoBtn) {
    copyDtoBtn.addEventListener('click', async () => {
        const payloadToCopy = JSON.stringify(
            latestOrderDto ?? window.OrderService.buildOrderDto(getFormOrderPayload()),
            null,
            2
        );

        try {
            await navigator.clipboard.writeText(payloadToCopy);
            notifyUser('DTO скопійовано в буфер обміну', 'info');
        } catch (error) {
            console.error('Не вдалося скопіювати JSON DTO:', error);
            notifyUser('Не вдалося скопіювати JSON DTO', 'error');
        }
    });
}

if (orderForm) {
    orderForm.addEventListener('input', () => {
        saveOrderFormDraft();
        updateDtoPreview();
    });

    orderForm.addEventListener('change', () => {
        saveOrderFormDraft();
        updateDtoPreview();
    });

    orderForm.addEventListener('submit', event => {
        event.preventDefault();

        const formData = new FormData(orderForm);

        const rawName = String(formData.get('clientName') || '');
        const rawPhone = String(formData.get('clientPhone') || '');
        const rawEmail = String(formData.get('clientEmail') || '');
        const rawDeliveryMethod = String(formData.get('deliveryMethod') || 'pickup');
        const rawDeliveryAddress = String(formData.get('deliveryAddress') || '');
        const rawPaymentMethod = String(formData.get('paymentMethod') || 'card');
        const rawPromo = String(formData.get('orderPromo') || '');

        const cleanName = rawName.trim().replace(/\s+/g, ' ');
        const cleanPhone = rawPhone.replace(/[\s()-]/g, '');
        const cleanEmail = rawEmail.trim().toLowerCase();
        const cleanPromo = rawPromo.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');

        if (!validateCheckoutForm(cleanName, cleanPhone, cleanEmail)) {
            notifyUser('Перевірте коректність заповнення полів форми', 'error');
            return;
        }

        completeCheckoutProcess(
            cleanName,
            cleanPhone,
            cleanEmail,
            cleanPromo,
            rawDeliveryMethod,
            rawDeliveryAddress,
            rawPaymentMethod
        );
    });
}

window.addEventListener('storage', event => {
    if (event.key === CART_STORAGE_KEY || event.key === null) {
        cart = loadCartFromStorage();
        updateUI();
    }

    if (event.key === THEME_STORAGE_KEY || event.key === null) {
        const theme = event.key === null ? null : event.newValue;
        applyTheme(theme === 'dark' || theme === 'light' ? theme : 'light');
    }

    if (event.key === FAVORITES_STORAGE_KEY || event.key === null) {
        favoriteProductIds = loadFavoritesFromStorage();
        renderFavoritesZone();
    }
});

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    cart = loadCartFromStorage();
    favoriteProductIds = loadFavoritesFromStorage();
    updateUI();
    restoreOrderFormDraft();
    updateDtoPreview();

    globalStoreProducts = localProducts;
    allProducts = localProducts;

    populateCategorySelect(allProducts);

    catalogState = readStateFromURL();
    catalogState.category = validateCategory(catalogState.category);

    applyStateToControls();
    updateCatalog('replace');

    renderFavoritesZone();

    if (window.UIPlugins) {
        window.UIPlugins.initPromoSlider();
        window.UIPlugins.initScrollAnimations();
        window.UIPlugins.refreshIcons();
    }

    const loader = document.getElementById('loader');
    if (loader) loader.classList.add('hidden');
});