// js/products.js
import { db, storage } from './firebase-config.js';
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";
import { formatPrice } from './app.js';

// Elements - Table & Filters
const tbody = document.getElementById('products-tbody');
const searchInput = document.getElementById('product-search');
const categoryFilter = document.getElementById('category-filter');
const addProductBtn = document.getElementById('add-product-btn');

// Elements - Modal & Form
const modalOverlay = document.getElementById('product-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const cancelModalBtn = document.getElementById('cancel-modal-btn');
const saveProductBtn = document.getElementById('save-product-btn');
const productForm = document.getElementById('product-form');
const modalTitle = document.getElementById('modal-title');

// Form Fields
const fId = document.getElementById('product-id');
const fName = document.getElementById('p-name');
const fSku = document.getElementById('p-sku');
const fPrice = document.getElementById('p-price');
const fOldPrice = document.getElementById('p-oldprice');
const fCategory = document.getElementById('p-category');
const fStock = document.getElementById('p-stock');
const fSizes = document.getElementById('p-sizes');
const fHsn = document.getElementById('p-hsn');
const fDesc = document.getElementById('p-desc');
const fFeatured = document.getElementById('p-featured');
const fTrending = document.getElementById('p-trending');

// Image Upload
const dropzone = document.getElementById('image-dropzone');
const fileInput = document.getElementById('file-input');
const previewContainer = document.getElementById('image-preview-container');

// State
let allProducts = [];
let existingImageUrls = [];
let pendingFiles = [];

// ======================== INITIALIZATION ========================
async function loadProducts() {
    try {
        const colRef = collection(db, 'products');
        const snap = await getDocs(colRef);
        allProducts = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        renderTable(allProducts);
    } catch (e) {
        console.error("Error loading products:", e);
        window.showToast("Failed to load products.", "error");
    }
}

function renderTable(products) {
    tbody.innerHTML = '';
    if (products.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;">No products found.</td></tr>';
        return;
    }

    products.forEach(p => {
        const tr = document.createElement('tr');
        const img = p.image || (p.gallery && p.gallery[0]) || 'https://via.placeholder.com/48';
        const stockHtml = p.stock !== undefined ? (p.stock < 10 ? `<span style="color:var(--danger);font-weight:bold;">${p.stock}</span>` : p.stock) : 'N/A';
        
        tr.innerHTML = `
            <td><img src="${img}" style="width:48px;height:48px;border-radius:6px;object-fit:cover;"></td>
            <td><strong>${p.name || 'Untitled'}</strong></td>
            <td><span class="badge badge-pending">${p.sku || 'N/A'}</span></td>
            <td>${p.category || 'N/A'}</td>
            <td>${formatPrice(p.price || 0)}</td>
            <td>${stockHtml}</td>
            <td>
                <button class="btn btn-outline edit-btn" style="padding: 4px 8px; font-size:12px; border-color:var(--gold-primary); color:var(--gold-primary);" data-id="${p.id}">Edit</button>
                <button class="btn btn-danger delete-btn" style="padding: 4px 8px; font-size:12px;" data-id="${p.id}">Del</button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    // Attach Action Listeners
    document.querySelectorAll('.edit-btn').forEach(btn => btn.addEventListener('click', (e) => openEditModal(e.target.dataset.id)));
    document.querySelectorAll('.delete-btn').forEach(btn => btn.addEventListener('click', (e) => deleteProduct(e.target.dataset.id)));
}

// Search & Filter
function filterProducts() {
    const q = searchInput.value.toLowerCase();
    const cat = categoryFilter.value;
    
    const filtered = allProducts.filter(p => {
        const matchesQuery = (p.name && p.name.toLowerCase().includes(q)) || (p.sku && p.sku.toLowerCase().includes(q));
        const matchesCat = cat === 'all' || p.category === cat;
        return matchesQuery && matchesCat;
    });
    
    renderTable(filtered);
}

searchInput.addEventListener('input', filterProducts);
categoryFilter.addEventListener('change', filterProducts);

// ======================== DELETE PRODUCT ========================
async function deleteProduct(id) {
    if (!confirm('Are you sure you want to delete this product?')) return;
    
    try {
        const loader = document.getElementById('global-loader');
        loader.classList.remove('hidden');
        
        await deleteDoc(doc(db, 'products', id));
        window.showToast("Product deleted successfully.", "success");
        await loadProducts(); // Refresh
        
        loader.classList.add('hidden');
    } catch (error) {
        console.error("Delete error:", error);
        window.showToast(error.message, "error");
        document.getElementById('global-loader').classList.add('hidden');
    }
}

// ======================== MODAL LOGIC ========================
function openModal() {
    modalOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeModal() {
    modalOverlay.classList.remove('active');
    document.body.style.overflow = '';
    resetForm();
}

closeModalBtn.addEventListener('click', closeModal);
cancelModalBtn.addEventListener('click', closeModal);
addProductBtn.addEventListener('click', () => {
    resetForm();
    modalTitle.textContent = "Add New Product";
    openModal();
});

function resetForm() {
    productForm.reset();
    fId.value = '';
    existingImageUrls = [];
    pendingFiles = [];
    renderImagePreviews();
}

function openEditModal(id) {
    const p = allProducts.find(prod => prod.id === id);
    if (!p) return;

    resetForm();
    modalTitle.textContent = "Edit Product";
    fId.value = p.id;
    fName.value = p.name || '';
    fSku.value = p.sku || '';
    fPrice.value = p.price || '';
    fOldPrice.value = p.oldPrice || '';
    fCategory.value = p.category || '';
    fStock.value = p.stock !== undefined ? p.stock : 10;
    fSizes.value = p.sizes ? p.sizes.join(', ') : '';
    fHsn.value = p.hsn || '';
    fDesc.value = p.description || '';
    fFeatured.checked = p.featured || false;
    fTrending.checked = p.trending || false;

    // Handle existing images
    if (p.gallery && p.gallery.length > 0) {
        existingImageUrls = [...p.gallery];
    } else if (p.image) {
        existingImageUrls = [p.image];
    }
    renderImagePreviews();
    
    openModal();
}

// ======================== IMAGE UPLOAD & PREVIEW ========================
dropzone.addEventListener('click', () => fileInput.click());
dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('dragover'); });
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    handleFiles(e.dataTransfer.files);
});
fileInput.addEventListener('change', (e) => handleFiles(e.target.files));

async function handleFiles(files) {
    for (let i = 0; i < files.length; i++) {
        if (!files[i].type.startsWith('image/')) continue;
        
        // Compress Image
        const compressedBlob = await compressImage(files[i]);
        const fileObj = {
            id: Date.now() + i, // Unique local ID
            blob: compressedBlob,
            url: URL.createObjectURL(compressedBlob)
        };
        pendingFiles.push(fileObj);
    }
    renderImagePreviews();
    fileInput.value = ''; // Reset
}

function compressImage(file) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_SIZE = 1000;
                let width = img.width;
                let height = img.height;
                if (width > height && width > MAX_SIZE) {
                    height *= MAX_SIZE / width;
                    width = MAX_SIZE;
                } else if (height > MAX_SIZE) {
                    width *= MAX_SIZE / height;
                    height = MAX_SIZE;
                }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.8);
            };
        };
    });
}

function renderImagePreviews() {
    previewContainer.innerHTML = '';
    
    // Existing Images
    existingImageUrls.forEach((url, idx) => {
        const div = document.createElement('div');
        div.className = 'image-preview';
        div.innerHTML = `
            <img src="${url}" alt="Existing">
            <button type="button" class="image-remove" title="Remove image" onclick="event.stopPropagation(); removeExistingImage(${idx})">&times;</button>
        `;
        previewContainer.appendChild(div);
    });

    // Pending Files
    pendingFiles.forEach((fileObj) => {
        const div = document.createElement('div');
        div.className = 'image-preview';
        div.innerHTML = `
            <img src="${fileObj.url}" alt="Pending">
            <button type="button" class="image-remove" title="Remove image" onclick="event.stopPropagation(); removePendingImage(${fileObj.id})">&times;</button>
        `;
        previewContainer.appendChild(div);
    });
}

// Export for inline event handlers
window.removeExistingImage = function(index) {
    existingImageUrls.splice(index, 1);
    renderImagePreviews();
};

window.removePendingImage = function(id) {
    pendingFiles = pendingFiles.filter(f => f.id !== id);
    renderImagePreviews();
};

// ======================== SAVE PRODUCT ========================
saveProductBtn.addEventListener('click', async () => {
    // Basic Validation
    if (!productForm.checkValidity()) {
        productForm.reportValidity();
        return;
    }
    
    if (existingImageUrls.length === 0 && pendingFiles.length === 0) {
        window.showToast('Please upload at least one image.', 'error');
        return;
    }

    const loader = document.getElementById('global-loader');
    loader.classList.remove('hidden');
    saveProductBtn.disabled = true;
    saveProductBtn.textContent = 'Saving...';

    try {
        // 1. Upload Pending Files to Firebase Storage
        const newUploadedUrls = [];
        for (let fileObj of pendingFiles) {
            const fileName = `products/${Date.now()}_${Math.floor(Math.random() * 1000)}.jpg`;
            const storageRef = ref(storage, fileName);
            const snapshot = await uploadBytes(storageRef, fileObj.blob);
            const downloadUrl = await getDownloadURL(snapshot.ref);
            newUploadedUrls.push(downloadUrl);
        }

        // 2. Combine Images
        const finalGallery = [...existingImageUrls, ...newUploadedUrls];
        const mainImage = finalGallery[0]; // First image is the main one

        // 3. Prepare Data
        const productData = {
            name: fName.value.trim(),
            sku: fSku.value.trim() || `SKU-${Date.now().toString().slice(-6)}`,
            price: parseFloat(fPrice.value),
            category: fCategory.value,
            stock: parseInt(fStock.value) || 0,
            image: mainImage,
            gallery: finalGallery,
            description: fDesc.value.trim(),
            featured: fFeatured.checked,
            trending: fTrending.checked,
            updatedAt: new Date().toISOString()
        };

        if (fOldPrice.value) productData.oldPrice = parseFloat(fOldPrice.value);
        if (fHsn.value) productData.hsn = fHsn.value.trim();
        if (fSizes.value) productData.sizes = fSizes.value.split(',').map(s => s.trim()).filter(s => s);

        // 4. Save to Firestore
        if (fId.value) {
            // Update
            await updateDoc(doc(db, 'products', fId.value), productData);
            window.showToast('Product updated successfully!', 'success');
        } else {
            // Add
            productData.createdAt = new Date().toISOString();
            productData.reviewCount = 0;
            productData.rating = 0;
            await addDoc(collection(db, 'products'), productData);
            window.showToast('Product created successfully!', 'success');
        }

        closeModal();
        await loadProducts();

    } catch (error) {
        console.error("Save Error:", error);
        window.showToast(error.message, 'error');
    } finally {
        saveProductBtn.disabled = false;
        saveProductBtn.textContent = 'Save Product';
        loader.classList.add('hidden');
    }
});

// Trigger initial load from auth.js
window.initProducts = async function() {
    await loadProducts();
};
