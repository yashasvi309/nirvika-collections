// ==================== APP.JS ====================
// Main entry for index.html — fetches products from Firebase,
// renders the product grid, and handles Three.js + GSAP animations.
// Also contains shared cart/checkout utilities used across pages.

import { fetchProducts } from "./firebase-config.js";

// -------------------- CONSTANTS --------------------
const WHATSAPP_NUMBER = "918019032551";

// -------------------- SHARED UTILITIES --------------------
// (Merged from products-data.js — used by both index and product pages)

// Currency formatter (INR)
export function formatPrice(amount) {
    return "₹" + Number(amount).toLocaleString("en-IN");
}

// Discount percentage
export function calcDiscount(oldPrice, price) {
    return Math.round(((oldPrice - price) / oldPrice) * 100);
}

// Cart utilities
export function getCart() {
    const data = localStorage.getItem("nirvika_cart");
    return data ? JSON.parse(data) : [];
}

export function saveCart(cart) {
    localStorage.setItem("nirvika_cart", JSON.stringify(cart));
}

export function updateCartCount() {
    const countEl = document.getElementById("cart-count");
    if (countEl) {
        const cart = getCart();
        const total = cart.reduce((sum, item) => sum + item.qty, 0);
        countEl.textContent = total;
    }
}

// We store fetched products globally so addToCart can access them
let products = [];

export function addToCart(id) {
    const product = products.find(p => String(p.id) === String(id));
    if (!product) return;
    const cart = getCart();
    const existing = cart.find(item => String(item.id) === String(id));
    if (existing) {
        existing.qty += 1;
    } else {
        cart.push({ id: product.id, name: product.name, price: product.price, image: product.image, qty: 1 });
    }
    saveCart(cart);
    updateCartCount();
    renderCartDrawer(); // refresh drawer if open
}

// -------------------- WHATSAPP CHECKOUT --------------------

// Build WhatsApp link for entire cart
export function checkoutViaWhatsApp() {
    const cart = getCart();
    if (cart.length === 0) return;

    let message = "🛍️ *Order from Nirvika Collections*\n";
    message += "━━━━━━━━━━━━━━━━━━\n\n";

    let grandTotal = 0;
    cart.forEach((item, i) => {
        const itemTotal = item.price * item.qty;
        grandTotal += itemTotal;
        message += `${i + 1}. *${item.name}*\n`;
        message += `   Qty: ${item.qty} × ${formatPrice(item.price)} = ${formatPrice(itemTotal)}\n\n`;
    });

    message += "━━━━━━━━━━━━━━━━━━\n";
    message += `💰 *Total: ${formatPrice(grandTotal)}*\n\n`;
    message += "Please confirm my order. Thank you! 🙏";

    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank");
}

// Build WhatsApp link for a single product (Buy Now)
export function buyNowViaWhatsApp(productName, price, qty) {
    const total = price * qty;
    let message = "🛍️ *Order from Nirvika Collections*\n";
    message += "━━━━━━━━━━━━━━━━━━\n\n";
    message += `*${productName}*\n`;
    message += `Qty: ${qty} × ${formatPrice(price)} = ${formatPrice(total)}\n\n`;
    message += "━━━━━━━━━━━━━━━━━━\n";
    message += `💰 *Total: ${formatPrice(total)}*\n\n`;
    message += "I'd like to buy this. Please confirm! 🙏";

    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank");
}

// -------------------- CART DRAWER --------------------

function createCartDrawer() {
    // Only create once
    if (document.getElementById("cart-drawer")) return;

    const overlay = document.createElement("div");
    overlay.className = "cart-overlay";
    overlay.id = "cart-overlay";
    overlay.addEventListener("click", closeCartDrawer);

    const drawer = document.createElement("aside");
    drawer.className = "cart-drawer";
    drawer.id = "cart-drawer";
    drawer.innerHTML = `
        <div class="cart-drawer__header">
            <h2 class="cart-drawer__title">Your Cart</h2>
            <button class="cart-drawer__close" id="cart-drawer-close" aria-label="Close cart">✕</button>
        </div>
        <div class="cart-drawer__items" id="cart-drawer-items"></div>
        <div class="cart-drawer__footer" id="cart-drawer-footer"></div>
    `;

    document.body.appendChild(overlay);
    document.body.appendChild(drawer);

    document.getElementById("cart-drawer-close").addEventListener("click", closeCartDrawer);
}

export function renderCartDrawer() {
    const itemsEl = document.getElementById("cart-drawer-items");
    const footerEl = document.getElementById("cart-drawer-footer");
    if (!itemsEl || !footerEl) return;

    const cart = getCart();

    if (cart.length === 0) {
        itemsEl.innerHTML = `
            <div class="cart-drawer__empty">
                <span class="cart-drawer__empty-icon">🛒</span>
                <p>Your cart is empty</p>
            </div>`;
        footerEl.innerHTML = "";
        return;
    }

    let html = "";
    let grandTotal = 0;

    cart.forEach(item => {
        const itemTotal = item.price * item.qty;
        grandTotal += itemTotal;
        html += `
            <div class="cart-drawer__item">
                <img class="cart-drawer__item-img" src="${item.image}" alt="${item.name}">
                <div class="cart-drawer__item-info">
                    <p class="cart-drawer__item-name">${item.name}</p>
                    <p class="cart-drawer__item-price">${formatPrice(item.price)}</p>
                    <div class="cart-drawer__item-qty">
                        <button class="cart-drawer__qty-btn" data-action="decrease" data-id="${item.id}">−</button>
                        <span>${item.qty}</span>
                        <button class="cart-drawer__qty-btn" data-action="increase" data-id="${item.id}">+</button>
                    </div>
                </div>
                <button class="cart-drawer__item-remove" data-id="${item.id}" aria-label="Remove item">🗑️</button>
            </div>`;
    });

    itemsEl.innerHTML = html;

    footerEl.innerHTML = `
        <div class="cart-drawer__total">
            <span>Total</span>
            <span>${formatPrice(grandTotal)}</span>
        </div>
        <button class="cart-drawer__checkout-btn" id="cart-checkout-btn">
            <svg class="cart-drawer__wa-icon" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
            </svg>
            Checkout via WhatsApp
        </button>`;

    // Attach qty & remove event listeners
    itemsEl.querySelectorAll(".cart-drawer__qty-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const id = btn.dataset.id;
            const action = btn.dataset.action;
            const cart = getCart();
            const item = cart.find(i => String(i.id) === String(id));
            if (!item) return;

            if (action === "increase") {
                item.qty += 1;
            } else {
                item.qty -= 1;
                if (item.qty <= 0) {
                    const idx = cart.indexOf(item);
                    cart.splice(idx, 1);
                }
            }
            saveCart(cart);
            updateCartCount();
            renderCartDrawer();
        });
    });

    itemsEl.querySelectorAll(".cart-drawer__item-remove").forEach(btn => {
        btn.addEventListener("click", () => {
            const id = btn.dataset.id;
            let cart = getCart();
            cart = cart.filter(i => String(i.id) !== String(id));
            saveCart(cart);
            updateCartCount();
            renderCartDrawer();
        });
    });

    document.getElementById("cart-checkout-btn").addEventListener("click", checkoutViaWhatsApp);
}

export function openCartDrawer() {
    createCartDrawer();
    renderCartDrawer();
    requestAnimationFrame(() => {
        document.getElementById("cart-drawer").classList.add("cart-drawer--open");
        document.getElementById("cart-overlay").classList.add("cart-overlay--visible");
        document.body.style.overflow = "hidden";
    });
}

export function closeCartDrawer() {
    const drawer = document.getElementById("cart-drawer");
    const overlay = document.getElementById("cart-overlay");
    if (drawer) drawer.classList.remove("cart-drawer--open");
    if (overlay) overlay.classList.remove("cart-overlay--visible");
    document.body.style.overflow = "";
}

// Expose functions globally for inline handlers
window.addToCart = addToCart;
window.openCartDrawer = openCartDrawer;
window.closeCartDrawer = closeCartDrawer;
window.checkoutViaWhatsApp = checkoutViaWhatsApp;
window.buyNowViaWhatsApp = buyNowViaWhatsApp;

// -------------------- GSAP --------------------
if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);
}

// -------------------- RENDER PRODUCTS (ASYNC) --------------------
const productList = document.getElementById("product-list");

// Show loading skeleton while products load
function showLoadingSkeleton() {
    if (!productList) return;
    for (let i = 0; i < 3; i++) {
        const skeleton = document.createElement("div");
        skeleton.className = "product product--skeleton";
        skeleton.innerHTML = `
            <div class="product__image-wrap skeleton-pulse" style="min-height:260px;background:rgba(255,255,255,0.04);border-radius:16px;"></div>
            <div class="product__body">
                <div class="skeleton-pulse" style="height:22px;width:60%;margin-bottom:10px;border-radius:6px;background:rgba(255,255,255,0.06);"></div>
                <div class="skeleton-pulse" style="height:16px;width:40%;border-radius:6px;background:rgba(255,255,255,0.04);"></div>
            </div>
        `;
        productList.appendChild(skeleton);
    }
}

function clearLoadingSkeleton() {
    if (!productList) return;
    productList.querySelectorAll(".product--skeleton").forEach(el => el.remove());
}

function renderProducts(productData) {
    if (!productList) return;

    productData.forEach((p, index) => {
        const div = document.createElement("div");
        div.className = "product";
        div.style.animationDelay = `${index * 0.12}s`;

        // Build star string
        const fullStars = Math.floor(p.rating || 0);
        const hasHalf = (p.rating || 0) % 1 >= 0.3;
        let starsHTML = "";
        for (let i = 0; i < 5; i++) {
            if (i < fullStars) starsHTML += '<span class="product__star product__star--filled">★</span>';
            else if (i === fullStars && hasHalf) starsHTML += '<span class="product__star product__star--half">★</span>';
            else starsHTML += '<span class="product__star">★</span>';
        }

        const discount = (p.oldPrice && p.price) ? calcDiscount(p.oldPrice, p.price) : 0;

        div.innerHTML = `
        <a href="product.html?id=${p.id}" class="product__link">
            <div class="product__image-wrap">
                <img src="${p.image || ''}" alt="${p.name || 'Product'}">
                <span class="product__badge">${p.category || ''}</span>
                ${discount > 0 ? `<span class="product__discount-badge">−${discount}%</span>` : ''}
            </div>
            <div class="product__body">
                <h3 class="product__name">${p.name || 'Untitled'}</h3>
                <div class="product__rating">
                    ${starsHTML}
                    <span class="product__review-count">(${p.reviewCount || 0})</span>
                </div>
                <div class="product__pricing">
                    <span class="product__price">${formatPrice(p.price || 0)}</span>
                    ${p.oldPrice ? `<span class="product__old-price">${formatPrice(p.oldPrice)}</span>` : ''}
                    ${discount > 0 ? `<span class="product__discount">${discount}% off</span>` : ''}
                </div>
            </div>
        </a>
        <button class="product__cart-btn" onclick="event.preventDefault(); event.stopPropagation(); addToCart('${p.id}'); this.classList.add('product__cart-btn--added'); setTimeout(()=>this.classList.remove('product__cart-btn--added'),1200);">
            <span class="product__cart-btn-text">Add to Cart</span>
            <span class="product__cart-btn-check">✓ Added</span>
        </button>
        `;

        productList.appendChild(div);
    });
}

// Fetch and render
async function init() {
    showLoadingSkeleton();

    products = await fetchProducts();

    clearLoadingSkeleton();

    if (products.length === 0) {
        if (productList) {
            productList.innerHTML = `
                <div style="grid-column:1/-1; text-align:center; padding:60px 20px; font-family:'Work Sans',sans-serif;">
                    <p style="font-size:20px; color:#aaa; margin-bottom:12px;">No products found</p>
                    <p style="color:#666; font-size:14px;">Check back later or ensure your Firebase connection is configured.</p>
                </div>`;
        }
    } else {
        renderProducts(products);
    }
}

init();

// -------------------- INIT CART COUNT & CART DRAWER CLICK --------------------
updateCartCount();

// Wire up cart icon to open drawer
const cartIconEl = document.querySelector(".cart-icon");
if (cartIconEl) {
    cartIconEl.style.cursor = "pointer";
    cartIconEl.addEventListener("click", openCartDrawer);
}

// -------------------- NAVBAR SCROLL EFFECT --------------------
const navbarEl = document.querySelector(".navbar");
if (navbarEl) {
    window.addEventListener("scroll", () => {
        if (window.scrollY > 80) {
            navbarEl.classList.add("navbar--scrolled");
        } else {
            navbarEl.classList.remove("navbar--scrolled");
        }
    }, { passive: true });
}

// -------------------- SEARCH LOGIC --------------------
const searchInput = document.getElementById("search-input");
if (searchInput) {
    if (productList) {
        // We are on index.html, filter dynamically
        searchInput.addEventListener("input", (e) => {
            const query = e.target.value.toLowerCase().trim();
            if (query === "") {
                productList.innerHTML = "";
                renderProducts(products);
                return;
            }

            const filtered = products.filter(p => 
                (p.name && p.name.toLowerCase().includes(query)) || 
                (p.category && p.category.toLowerCase().includes(query))
            );

            productList.innerHTML = "";
            if (filtered.length === 0) {
                productList.innerHTML = `
                    <div style="grid-column:1/-1; text-align:center; padding:60px 20px; font-family:'Work Sans',sans-serif;">
                        <p style="font-size:20px; color:#aaa; margin-bottom:12px;">No products found for "${query}"</p>
                        <p style="color:#666; font-size:14px;">Try a different search term.</p>
                    </div>`;
            } else {
                renderProducts(filtered);
            }
        });

        // Initialize search from URL if present
        const params = new URLSearchParams(window.location.search);
        const initialSearch = params.get("search");
        if (initialSearch) {
            searchInput.value = initialSearch;
            // Wait for products to load before filtering
            const interval = setInterval(() => {
                if (products.length > 0) {
                    clearInterval(interval);
                    searchInput.dispatchEvent(new Event('input'));
                    setTimeout(() => {
                        const productSection = document.getElementById('product-list');
                        if (productSection) {
                            const y = productSection.getBoundingClientRect().top + window.scrollY - 100;
                            window.scrollTo({top: y, behavior: 'smooth'});
                        }
                    }, 100);
                }
            }, 100);
        }
    } else {
        // We are on product.html or another page, redirect on enter
        searchInput.addEventListener("keypress", (e) => {
            if (e.key === "Enter") {
                const query = e.target.value.trim();
                if (query) {
                    window.location.href = `index.html?search=${encodeURIComponent(query)}`;
                }
            }
        });
    }
}