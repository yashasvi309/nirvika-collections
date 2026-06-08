// ==================== PRODUCT DETAIL PAGE LOGIC ====================
// Fetches product data from Firebase and renders the detail page.

import { fetchProducts } from "./firebase-config.js";
import { formatPrice, calcDiscount, getCart, saveCart, updateCartCount, buyNowViaWhatsApp, openCartDrawer } from "./app.js";

document.addEventListener("DOMContentLoaded", async () => {
    // Get product ID from URL
    const params = new URLSearchParams(window.location.search);
    const productId = params.get("id");

    // Show loading state
    const pdpEl = document.querySelector(".pdp");

    // Fetch all products from Firebase
    const products = await fetchProducts();

    const product = products.find(p => String(p.id) === String(productId));

    if (!product) {
        pdpEl.innerHTML = `
            <div style="grid-column: 1/-1; text-align:center; padding:100px 20px;">
                <h2 style="font-size:28px; margin-bottom:16px;">Product Not Found</h2>
                <p style="color:#888; margin-bottom:30px; font-family:'Work Sans',sans-serif;">
                    The product you're looking for doesn't exist or has been removed.
                </p>
                <a href="index.html" style="color:gold; font-family:'Work Sans',sans-serif;">← Back to Shop</a>
            </div>`;
        return;
    }

    // Set page title
    document.title = `${product.name} — Nirvika Collections`;

    // Breadcrumb
    document.getElementById("breadcrumb-name").textContent = product.name;

    // ---------- GALLERY ----------
    const mainImage = document.getElementById("main-image");
    const thumbsContainer = document.getElementById("thumbs");
    const imageBadge = document.getElementById("image-badge");
    let currentImageIndex = 0;

    const gallery = product.gallery || [product.image];

    mainImage.src = gallery[0];
    mainImage.alt = product.name;
    imageBadge.textContent = `1 / ${gallery.length}`;

    gallery.forEach((src, i) => {
        const thumb = document.createElement("div");
        thumb.className = `pdp__thumb${i === 0 ? " pdp__thumb--active" : ""}`;
        thumb.innerHTML = `<img src="${src}" alt="${product.name} view ${i + 1}">`;
        thumb.addEventListener("click", () => selectImage(i));
        thumbsContainer.appendChild(thumb);
    });

    function selectImage(index) {
        currentImageIndex = index;
        mainImage.style.opacity = "0";
        setTimeout(() => {
            mainImage.src = gallery[index];
            mainImage.style.opacity = "1";
        }, 200);
        imageBadge.textContent = `${index + 1} / ${gallery.length}`;

        document.querySelectorAll(".pdp__thumb").forEach((t, i) => {
            t.classList.toggle("pdp__thumb--active", i === index);
        });
    }

    // Add transition to main image
    mainImage.style.transition = "opacity 0.3s ease";

    // ---------- PRODUCT INFO ----------
    document.getElementById("product-category").textContent = product.category || "";
    document.getElementById("product-title").textContent = product.name || "";
    document.getElementById("product-price").textContent = formatPrice(product.price || 0);

    const discount = (product.oldPrice && product.price) ? calcDiscount(product.oldPrice, product.price) : 0;
    if (product.oldPrice) {
        document.getElementById("product-old-price").textContent = formatPrice(product.oldPrice);
    }
    if (discount > 0) {
        document.getElementById("product-discount").textContent = `${discount}% off`;
    }

    document.getElementById("product-description").textContent = product.description || "";

    // Stars
    const starsContainer = document.getElementById("stars");
    const fullStars = Math.floor(product.rating || 0);
    const hasHalf = (product.rating || 0) % 1 >= 0.3;

    for (let i = 0; i < 5; i++) {
        const star = document.createElement("span");
        if (i < fullStars) {
            star.className = "pdp__star pdp__star--filled";
            star.textContent = "★";
        } else if (i === fullStars && hasHalf) {
            star.className = "pdp__star pdp__star--half";
            star.textContent = "★";
        } else {
            star.className = "pdp__star";
            star.textContent = "★";
        }
        starsContainer.appendChild(star);
    }
    document.getElementById("review-count").textContent = `${product.reviewCount || 0} reviews`;

    // ---------- QUANTITY ----------
    const qtyInput = document.getElementById("qty-input");
    document.getElementById("qty-minus").addEventListener("click", () => {
        const val = parseInt(qtyInput.value);
        if (val > 1) qtyInput.value = val - 1;
    });
    document.getElementById("qty-plus").addEventListener("click", () => {
        const val = parseInt(qtyInput.value);
        if (val < 10) qtyInput.value = val + 1;
    });

    // ---------- ADD TO CART ----------
    const addBtn = document.getElementById("add-to-cart-btn");
    addBtn.addEventListener("click", () => {
        const qty = parseInt(qtyInput.value) || 1;
        const cart = getCart();
        const existing = cart.find(item => String(item.id) === String(product.id));

        if (existing) {
            existing.qty += qty;
        } else {
            cart.push({
                id: product.id,
                name: product.name,
                price: product.price,
                image: product.image,
                qty: qty
            });
        }
        saveCart(cart);
        updateCartCount();

        // Visual feedback
        addBtn.classList.add("pdp__add-btn--added");
        setTimeout(() => {
            addBtn.classList.remove("pdp__add-btn--added");
        }, 1500);
    });

    // ---------- BUY NOW VIA WHATSAPP ----------
    const buyNowBtn = document.getElementById("buy-now-btn");
    if (buyNowBtn) {
        buyNowBtn.addEventListener("click", () => {
            const qty = parseInt(qtyInput.value) || 1;
            buyNowViaWhatsApp(product.name, product.price, qty);
        });
    }

    // ---------- WISHLIST ----------
    const wishlistBtn = document.getElementById("wishlist-btn");
    wishlistBtn.addEventListener("click", () => {
        wishlistBtn.classList.toggle("pdp__wishlist-btn--active");
        wishlistBtn.textContent = wishlistBtn.classList.contains("pdp__wishlist-btn--active") ? "♥" : "♡";
    });

    // ---------- DETAILS ACCORDION ----------
    const detailsToggle = document.getElementById("details-toggle");
    const detailsList = document.getElementById("details-list");

    if (product.details && Array.isArray(product.details)) {
        product.details.forEach(detail => {
            const li = document.createElement("li");
            li.textContent = detail;
            detailsList.appendChild(li);
        });
    }

    detailsToggle.addEventListener("click", () => {
        const expanded = detailsToggle.getAttribute("aria-expanded") === "true";
        detailsToggle.setAttribute("aria-expanded", !expanded);
        detailsList.classList.toggle("pdp__details-list--open");
    });

    // ---------- REVIEWS ----------
    const reviewsSummary = document.getElementById("reviews-summary");
    const starsStr = "★".repeat(Math.floor(product.rating || 0)) + (hasHalf ? "★" : "");

    reviewsSummary.innerHTML = `
        <span class="reviews-summary__score">${product.rating || 0}</span>
        <div class="reviews-summary__meta">
            <span class="reviews-summary__stars">${starsStr}</span>
            <span class="reviews-summary__count">Based on ${product.reviewCount || 0} reviews</span>
        </div>`;

    const reviewsList = document.getElementById("reviews-list");
    if (product.reviews && Array.isArray(product.reviews)) {
        product.reviews.forEach(review => {
            const card = document.createElement("div");
            card.className = "review-card";
            const reviewStars = "★".repeat(review.rating) + "☆".repeat(5 - review.rating);
            const formattedDate = new Date(review.date).toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric"
            });

            card.innerHTML = `
                <div class="review-card__header">
                    <span class="review-card__author">${review.author}</span>
                    <span class="review-card__date">${formattedDate}</span>
                </div>
                <div class="review-card__stars">${reviewStars}</div>
                <p class="review-card__text">${review.text}</p>`;
            reviewsList.appendChild(card);
        });
    }

    // Scroll to reviews on count click
    document.getElementById("review-count").addEventListener("click", () => {
        document.getElementById("reviews-section").scrollIntoView({ behavior: "smooth" });
    });

    // ---------- RELATED PRODUCTS ----------
    const relatedGrid = document.getElementById("related-grid");
    const relatedProducts = products.filter(p => String(p.id) !== String(product.id));

    relatedProducts.forEach(p => {
        const card = document.createElement("a");
        card.className = "related-card";
        card.href = `product.html?id=${p.id}`;
        card.innerHTML = `
            <img class="related-card__image" src="${p.image}" alt="${p.name}">
            <div class="related-card__body">
                <h3 class="related-card__name">${p.name}</h3>
                <p class="related-card__price">${formatPrice(p.price)}</p>
            </div>`;
        relatedGrid.appendChild(card);
    });

    // ---------- INIT CART COUNT & CART ICON ----------
    updateCartCount();

    // Wire up cart icon to open the drawer
    const cartIconEl = document.querySelector(".cart-icon");
    if (cartIconEl) {
        cartIconEl.style.cursor = "pointer";
        cartIconEl.addEventListener("click", openCartDrawer);
    }
});
