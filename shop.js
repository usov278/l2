'use strict';

const products = [
  { id: 'tomatoes', name: 'Томаты на ветке', group: 'produce', pack: '500 г', price: 249, text: 'Сочные красные томаты. Подойдут для салатов, бутербродов и домашнего соуса.' },
  { id: 'apples', name: 'Яблоки', group: 'produce', pack: '1 кг', price: 189, text: 'Хрустящие яблоки с лёгкой кислинкой. Можно есть свежими или добавлять в выпечку.' },
  { id: 'blueberries', name: 'Голубика', group: 'produce', pack: '250 г', price: 399, text: 'Целые ягоды голубики для каши, йогурта и десертов.' },
  { id: 'milk', name: 'Молоко 3,2%', group: 'dairy', pack: '1 л', price: 129, text: 'Пастеризованное коровье молоко для кофе, каш и выпечки.' },
  { id: 'eggs', name: 'Яйца куриные', group: 'dairy', pack: '6 шт.', price: 119, text: 'Куриные яйца для омлетов, теста и соусов.' },
  { id: 'bread', name: 'Хлеб на закваске', group: 'bakery', pack: '450 г', price: 219, text: 'Хлеб с хрустящей коркой и пористым мякишем. Подойдёт для тостов.' },
  { id: 'pasta', name: 'Паста тальятелле', group: 'pantry', pack: '400 г', price: 279, text: 'Широкая пшеничная паста, свёрнутая в гнёзда. Удобно делить на порции.' },
  { id: 'honey', name: 'Цветочный мёд', group: 'pantry', pack: '300 г', price: 369, text: 'Цветочный мёд для чая, каши и десертов.' },
  { id: 'oil', name: 'Оливковое масло', group: 'pantry', pack: '500 мл', price: 749, text: 'Оливковое масло для салатов и заправок.' }
];
const groups = {
  produce: 'Овощи, фрукты и ягоды', dairy: 'Молоко и яйца', bakery: 'Хлеб и выпечка', pantry: 'Бакалея'
};
const params = new URLSearchParams(location.search);
const fileMode = location.protocol === 'file:';
const storageKey = 'sgriadki-cart-v1';
const checkoutKey = 'sgriadki-last-order-v1';
const byId = id => document.getElementById(id);
const getProduct = id => products.find(product => product.id === id);
const rubles = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
const money = amount => rubles.format(amount);

function storageRead(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function storageWrite(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function readCart() {
  let saved;
  try {
    saved = JSON.parse(fileMode && params.has('basket') ? params.get('basket') : storageRead(storageKey));
  } catch {
    saved = null;
  }
  const lines = {};
  for (const { id } of products) {
    const quantity = saved?.lines?.[id];
    if (Number.isInteger(quantity) && quantity > 0) lines[id] = Math.min(quantity, 20);
  }
  return { lines, delivery: saved?.delivery === 'pickup' ? 'pickup' : 'courier', discount: saved?.discount === true };
}
const cart = readCart();

function syncLinks() {
  byId('cart-count').textContent = Object.values(cart.lines).reduce((sum, quantity) => sum + quantity, 0);
  if (!fileMode) return;
  const serialized = JSON.stringify(cart);
  document.querySelectorAll('a[href]').forEach(link => {
    const target = new URL(link.href);
    if (target.protocol !== 'file:' || !target.pathname.endsWith('.html') || link.getAttribute('href').startsWith('#')) return;
    target.searchParams.set('basket', serialized);
    link.href = target.href;
  });
  document.querySelectorAll('form[method="get"]').forEach(form => {
    let field = form.querySelector('input[name="basket"]');
    if (!field) {
      field = document.createElement('input');
      field.type = 'hidden';
      field.name = 'basket';
      form.append(field);
    }
    field.value = serialized;
  });
}

function saveCart() {
  const serialized = JSON.stringify(cart);
  storageWrite(storageKey, serialized);
  if (fileMode) {
    const url = new URL(location.href);
    url.searchParams.set('basket', serialized);
    try { history.replaceState(null, '', url.href); } catch { /* Links carry the cart in file mode. */ }
  }
  syncLinks();
}

function photo(id, variant = '') {
  return `<span class="food-photo food-${id} ${variant}" aria-hidden="true"></span>`;
}

function card(product) {
  return `<article class="product-card">
    <a class="product-image" href="product.html?id=${product.id}" aria-label="${product.name}">${photo(product.id)}</a>
    <div class="product-copy">
      <h3><a href="product.html?id=${product.id}">${product.name}</a></h3>
      <p class="product-meta"><data value="${product.price}">${money(product.price)}</data> <small>/ ${product.pack}</small></p>
      <button class="button button-outline" type="button" data-add="${product.id}" aria-label="В корзину: ${product.name}">В корзину</button>
    </div>
  </article>`;
}

function showCards(container, items) {
  container.innerHTML = items.map(card).join('');
}

function setQuantity(id, amount) {
  if (amount > 0) cart.lines[id] = Math.min(amount, 20);
  else delete cart.lines[id];
  saveCart();
}

function renderCatalog() {
  const query = (params.get('q') || '').slice(0, 80).trim();
  const group = params.get('group');
  const sort = params.get('sort');
  const max = Number(params.get('max'));
  byId('search').value = query;
  byId('filter-query').value = query;
  byId('group').value = Object.hasOwn(groups, group) ? group : '';
  byId('sort').value = ['cheaper', 'pricier', 'name'].includes(sort) ? sort : '';
  byId('price').value = max >= 1 && max <= 10000 ? max : '';
  const shown = products.filter(product =>
    (!byId('group').value || product.group === group)
    && (!byId('price').value || product.price <= max)
    && (!query || product.name.toLowerCase().includes(query.toLowerCase()))
  );
  if (sort === 'cheaper') shown.sort((a, b) => a.price - b.price);
  if (sort === 'pricier') shown.sort((a, b) => b.price - a.price);
  if (sort === 'name') shown.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  byId('results-title').textContent = query ? `Поиск: «${query}»` : groups[group] || 'Продукты';
  byId('result-count').textContent = `Найдено: ${shown.length}`;
  if (shown.length) showCards(byId('catalog'), shown);
  else byId('catalog').innerHTML = '<p>По этим условиям ничего не найдено.</p>';
}

function renderProduct() {
  const product = getProduct(params.get('id')) || products[0];
  const index = products.indexOf(product);
  const previous = products[(index + products.length - 1) % products.length];
  const next = products[(index + 1) % products.length];
  document.title = `${product.name} | С грядки`;
  document.querySelector('h1').textContent = product.name;
  document.querySelector('.title-row [aria-current="page"]').textContent = product.name;
  byId('product').innerHTML = `
    <div class="product-stage">
      <figure class="wrap stage-inner">
        <a class="arrow" href="product.html?id=${previous.id}" aria-label="Предыдущий товар: ${previous.name}">←</a>
        <div class="stage-image" role="img" aria-label="${product.name}">${photo(product.id)}</div>
        <a class="arrow" href="product.html?id=${next.id}" aria-label="Следующий товар: ${next.name}">→</a>
      </figure>
    </div>
    <article class="wrap detail-panel">
      <p class="label-text"><a href="catalog.html?group=${product.group}">${groups[product.group]}</a></p>
      <h2>${product.name}</h2>
      <p>${product.text}</p>
      <p class="product-meta"><data value="${product.price}">${money(product.price)}</data> <small>/ ${product.pack}</small></p>
      <form id="product-form" class="buy">
        <label for="quantity">Количество упаковок</label>
        <input id="quantity" name="quantity" type="number" value="1" min="1" max="20" required>
        <button type="submit" class="button">Добавить в корзину</button>
        <output id="product-status" aria-live="polite"></output>
      </form>
    </article>`;
  byId('product-form').addEventListener('submit', event => {
    event.preventDefault();
    addItem(product.id, Number(byId('quantity').value), byId('product-status'));
  });
  showCards(byId('related'), products.filter(item => item !== product).slice(0, 4));
}

function addItem(id, quantity, messageTarget) {
  const current = cart.lines[id] || 0;
  setQuantity(id, current + quantity);
  messageTarget.textContent = current + quantity > 20 ? 'Лимит: 20 упаковок' : 'Добавлено';
}

function lineItems() {
  return products.filter(product => cart.lines[product.id]).map(product => {
    const quantity = cart.lines[product.id];
    return { product, quantity, total: quantity * product.price };
  });
}

function amounts() {
  const subtotal = lineItems().reduce((sum, line) => sum + line.total, 0);
  const discount = cart.discount ? Math.round(subtotal * 0.1) : 0;
  const delivery = subtotal && cart.delivery === 'courier' ? 249 : 0;
  return { subtotal, discount, delivery, total: subtotal - discount + delivery };
}

function totals() {
  const { subtotal, discount, delivery, total } = amounts();
  return `<dl class="total-list">
    <div><dt>Товары</dt><dd>${money(subtotal)}</dd></div>
    <div><dt>Скидка</dt><dd>−${money(discount)}</dd></div>
    <div><dt>Доставка</dt><dd>${money(delivery)}</dd></div>
    <div class="grand-total"><dt>Итого</dt><dd>${money(total)}</dd></div>
  </dl>`;
}

function updateTotals() {
  byId('cart-totals').innerHTML = `${totals()}<a class="button" href="checkout.html">Оформить заказ</a>`;
  syncLinks();
}

function renderCart() {
  const lines = lineItems();
  const section = byId('cart-content');
  byId('cart-options').hidden = lines.length === 0;
  if (!lines.length) {
    section.innerHTML = '<div class="notice"><h2>Корзина пуста</h2><p><a href="catalog.html">Перейти в каталог</a></p></div>';
    syncLinks();
    return;
  }
  section.innerHTML = `<section class="table-wrap" aria-label="Состав корзины" tabindex="0">
    <table><caption class="sr">Состав корзины</caption><thead><tr><th scope="col">Товар</th><th scope="col">Цена</th><th scope="col">Количество</th><th scope="col">Сумма</th><th scope="col">Действие</th></tr></thead>
    <tbody>${lines.map(({ product, quantity, total }) => `<tr>
      <th scope="row"><a class="line-product" href="product.html?id=${product.id}"><span class="thumb">${photo(product.id)}</span><span>${product.name}<small>${product.pack}</small></span></a></th>
      <td>${money(product.price)}</td><td><input data-quantity="${product.id}" type="number" required min="1" max="20" value="${quantity}" aria-label="Количество: ${product.name}"></td>
      <td data-total="${product.id}">${money(total)}</td><td><button class="remove" type="button" data-remove="${product.id}" aria-label="Удалить: ${product.name}">×</button></td>
    </tr>`).join('')}</tbody></table>
  </section>`;
  updateTotals();
}

function initCart() {
  byId('delivery-choice').value = cart.delivery;
  renderCart();
  byId('cart-content').addEventListener('change', event => {
    const input = event.target;
    const product = getProduct(input.dataset.quantity);
    if (!product) return;
    if (!input.checkValidity()) {
      input.reportValidity();
      input.value = cart.lines[product.id];
      return;
    }
    const quantity = input.valueAsNumber;
    setQuantity(product.id, quantity);
    document.querySelector(`[data-total="${product.id}"]`).textContent = money(product.price * quantity);
    updateTotals();
  });
  byId('cart-content').addEventListener('click', event => {
    const button = event.target.closest('[data-remove]');
    if (!button) return;
    setQuantity(button.dataset.remove, 0);
    renderCart();
    (document.querySelector('[data-remove]') || document.querySelector('#cart-content a')).focus();
  });
  byId('clear-cart').addEventListener('click', () => {
    cart.lines = {};
    cart.discount = false;
    saveCart();
    renderCart();
    document.querySelector('#cart-content a').focus();
  });
  byId('delivery-choice').addEventListener('change', event => {
    cart.delivery = event.target.value;
    saveCart();
    updateTotals();
  });
  if (cart.discount) {
    byId('promo').value = 'MARKET10';
    byId('coupon-status').textContent = 'Скидка применена.';
  }
  byId('coupon').addEventListener('submit', event => {
    event.preventDefault();
    cart.discount = byId('promo').value.trim().toUpperCase() === 'MARKET10';
    byId('coupon-status').textContent = cart.discount ? 'Скидка применена.' : 'Промокод не найден.';
    saveCart();
    updateTotals();
  });
}

function initCheckout() {
  const form = byId('checkout');
  if (!lineItems().length) {
    byId('checkout-empty').hidden = false;
    return;
  }
  form.hidden = false;
  form.querySelector(`[name="delivery"][value="${cart.delivery}"]`).checked = true;
  function refreshReview() {
    const courier = form.elements.delivery.value === 'courier';
    const fields = byId('address-fields');
    fields.hidden = !courier;
    fields.querySelectorAll('input').forEach(input => {
      input.required = courier;
      input.disabled = !courier;
    });
    byId('review').innerHTML = `<ul class="review-lines">${lineItems().map(({product, quantity}) => `<li>${product.name} × ${quantity}</li>`).join('')}</ul>${totals()}`;
  }
  refreshReview();
  form.addEventListener('change', event => {
    if (event.target.name !== 'delivery') return;
    cart.delivery = form.elements.delivery.value;
    saveCart();
    refreshReview();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const number = Date.now().toString(36).toUpperCase();
    const total = amounts().total;
    const stored = storageWrite(checkoutKey, JSON.stringify({
      number, total, method: cart.delivery, lines: { ...cart.lines }
    }));
    cart.lines = {};
    cart.discount = false;
    saveCart();
    form.reset();
    form.hidden = true;
    byId('confirmation-text').textContent = `Заказ № ${number} на сумму ${money(total)}. ${stored ? 'Сводка сохранена в браузере.' : 'Сводка доступна на этой странице.'}`;
    byId('confirmation').hidden = false;
    byId('confirmation').focus();
  });
}

if (byId('popular')) showCards(byId('popular'), products.slice(0, 8));
if (byId('catalog')) renderCatalog();
if (byId('product')) renderProduct();
if (byId('cart-content')) initCart();
if (byId('checkout')) initCheckout();
document.addEventListener('click', event => {
  const button = event.target.closest('[data-add]');
  if (button) addItem(button.dataset.add, 1, button);
});
syncLinks();
