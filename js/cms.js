import { db, storage } from './firebase-config.js';
import { doc, getDoc, setDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";

// DOM Elements
const announcementInput = document.getElementById('input-announcement');
const announcementToggle = document.getElementById('toggle-announcement');
const saveAnnouncementBtn = document.getElementById('btn-save-announcement');

// Firestore Document Reference
// We will store all settings in a single document: 'settings/global'
const settingsDocRef = doc(db, 'settings', 'global');

// State
let globalSettings = {
    announcement: { text: '', enabled: true },
    logoUrl: '',
    banners: [],
    collectionImages: {},
    aboutImages: []
};

// Initialize
window.initCMS = async function() {
    await fetchSettings();
    setupDropzones();
    setupEventListeners();
};

async function fetchSettings() {
    try {
        const docSnap = await getDoc(settingsDocRef);
        if (docSnap.exists()) {
            globalSettings = { ...globalSettings, ...docSnap.data() };
        } else {
            // Create default document if it doesn't exist
            await setDoc(settingsDocRef, globalSettings);
        }
        renderUI();
    } catch (error) {
        console.error("Error fetching CMS settings:", error);
        if (window.showToast) window.showToast("Failed to load CMS data.", "error");
    }
}

function renderUI() {
    // Announcement
    if (globalSettings.announcement) {
        announcementInput.value = globalSettings.announcement.text || '';
        announcementToggle.checked = globalSettings.announcement.enabled !== false;
    }

    // Logo
    renderPreviews('preview-logo', globalSettings.logoUrl ? [{ url: globalSettings.logoUrl }] : [], 'logo');

    // Banners
    renderPreviews('preview-banners', globalSettings.banners || [], 'banners', true);

    // About Images
    renderPreviews('preview-about', globalSettings.aboutImages || [], 'about');

    // Collection Images
    renderCollectionPreviews();
}

function renderPreviews(containerId, items, type, isBanner = false) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    container.innerHTML = '';
    
    items.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = `preview-item ${isBanner ? 'banner-format' : ''}`;
        
        // Handle string vs object
        const url = typeof item === 'string' ? item : item.url;
        const storagePath = typeof item === 'string' ? null : item.path;
        
        div.innerHTML = `
            <img src="${url}" alt="Preview">
            <button class="preview-action" data-type="${type}" data-index="${index}" data-path="${storagePath}">×</button>
            ${type === 'collection' ? `<div class="preview-label">${item.collectionName}</div>` : ''}
        `;
        container.appendChild(div);
    });
    
    // Add delete listeners
    container.querySelectorAll('.preview-action').forEach(btn => {
        btn.addEventListener('click', handleDeleteImage);
    });
}

function renderCollectionPreviews() {
    const container = document.getElementById('preview-collections');
    if (!container) return;
    
    const items = [];
    for (const [key, value] of Object.entries(globalSettings.collectionImages || {})) {
        if (value) {
            items.push({ url: value.url, path: value.path, collectionName: key });
        }
    }
    renderPreviews('preview-collections', items, 'collection');
}

// ---- EVENT LISTENERS ---- //
function setupEventListeners() {
    saveAnnouncementBtn.addEventListener('click', async () => {
        const text = announcementInput.value;
        const enabled = announcementToggle.checked;
        
        const overlay = document.getElementById('overlay-announcement');
        overlay.classList.add('active');
        
        try {
            await updateDoc(settingsDocRef, {
                announcement: { text, enabled }
            });
            globalSettings.announcement = { text, enabled };
            if (window.showToast) window.showToast('Announcement saved.', 'success');
        } catch (error) {
            console.error("Error saving announcement:", error);
            if (window.showToast) window.showToast('Failed to save.', 'error');
        } finally {
            overlay.classList.remove('active');
        }
    });

    document.getElementById('select-collection').addEventListener('change', renderCollectionPreviews);
}

// ---- DROPZONE SETUP ---- //
function setupDropzones() {
    setupDropzone('logo', false);
    setupDropzone('banners', true);
    setupDropzone('collections', false);
    setupDropzone('about', true);
}

function setupDropzone(type, allowMultiple) {
    const container = document.getElementById(`dropzone-${type}`);
    const input = document.getElementById(`file-${type}`);
    
    if (!container || !input) return;

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        container.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        container.addEventListener(eventName, () => container.classList.add('drag-over'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        container.addEventListener(eventName, () => container.classList.remove('drag-over'), false);
    });

    container.addEventListener('drop', (e) => {
        let dt = e.dataTransfer;
        let files = dt.files;
        handleFiles(files, type, allowMultiple);
    });
    
    input.addEventListener('change', function() {
        handleFiles(this.files, type, allowMultiple);
        this.value = ''; // Reset input
    });
}

async function handleFiles(files, type, allowMultiple) {
    if (files.length === 0) return;
    
    const filesArray = allowMultiple ? Array.from(files) : [files[0]];
    const overlay = document.getElementById(`overlay-${type}`);
    
    if (overlay) overlay.classList.add('active');
    
    try {
        for (const file of filesArray) {
            if (!file.type.startsWith('image/')) continue;
            
            // Upload to Firebase Storage
            const fileExt = file.name.split('.').pop();
            const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
            const storagePath = `cms/${type}/${fileName}`;
            const fileRef = ref(storage, storagePath);
            
            const snapshot = await uploadBytes(fileRef, file);
            const downloadUrl = await getDownloadURL(snapshot.ref);
            
            const imageData = { url: downloadUrl, path: storagePath };
            
            // Update Firestore based on type
            if (type === 'logo') {
                if (globalSettings.logoUrl && globalSettings.logoPath) {
                    try { await deleteObject(ref(storage, globalSettings.logoPath)); } catch(e){}
                }
                globalSettings.logoUrl = downloadUrl;
                globalSettings.logoPath = storagePath;
                await updateDoc(settingsDocRef, { logoUrl: downloadUrl, logoPath: storagePath });
                
            } else if (type === 'banners') {
                globalSettings.banners = globalSettings.banners || [];
                globalSettings.banners.push(imageData);
                await updateDoc(settingsDocRef, { banners: globalSettings.banners });
                
            } else if (type === 'collections') {
                const colName = document.getElementById('select-collection').value;
                globalSettings.collectionImages = globalSettings.collectionImages || {};
                
                // Delete old image if exists
                if (globalSettings.collectionImages[colName] && globalSettings.collectionImages[colName].path) {
                    try { await deleteObject(ref(storage, globalSettings.collectionImages[colName].path)); } catch(e){}
                }
                
                globalSettings.collectionImages[colName] = imageData;
                await updateDoc(settingsDocRef, { collectionImages: globalSettings.collectionImages });
                
            } else if (type === 'about') {
                globalSettings.aboutImages = globalSettings.aboutImages || [];
                globalSettings.aboutImages.push(imageData);
                await updateDoc(settingsDocRef, { aboutImages: globalSettings.aboutImages });
            }
        }
        
        renderUI();
        if (window.showToast) window.showToast('Upload successful!', 'success');
        
    } catch (error) {
        console.error("Upload error:", error);
        if (window.showToast) window.showToast('Error uploading images.', 'error');
    } finally {
        if (overlay) overlay.classList.remove('active');
    }
}

async function handleDeleteImage(e) {
    const btn = e.target;
    const type = btn.getAttribute('data-type');
    const index = parseInt(btn.getAttribute('data-index'), 10);
    const storagePath = btn.getAttribute('data-path');
    
    if (!confirm("Are you sure you want to remove this image?")) return;
    
    try {
        // 1. Delete from Storage if path exists
        if (storagePath && storagePath !== 'null') {
            try {
                await deleteObject(ref(storage, storagePath));
            } catch (err) {
                console.warn("Could not delete from storage, might be already deleted or missing permissions.", err);
            }
        }
        
        // 2. Remove from Firestore
        if (type === 'logo') {
            globalSettings.logoUrl = '';
            globalSettings.logoPath = '';
            await updateDoc(settingsDocRef, { logoUrl: '', logoPath: '' });
            
        } else if (type === 'banners') {
            globalSettings.banners.splice(index, 1);
            await updateDoc(settingsDocRef, { banners: globalSettings.banners });
            
        } else if (type === 'collection') {
            // Need to find which collection this was
            const items = [];
            for (const [key, value] of Object.entries(globalSettings.collectionImages || {})) {
                if (value) items.push({ key, value });
            }
            if (items[index]) {
                const colName = items[index].key;
                delete globalSettings.collectionImages[colName];
                await updateDoc(settingsDocRef, { collectionImages: globalSettings.collectionImages });
            }
            
        } else if (type === 'about') {
            globalSettings.aboutImages.splice(index, 1);
            await updateDoc(settingsDocRef, { aboutImages: globalSettings.aboutImages });
        }
        
        renderUI();
        if (window.showToast) window.showToast('Image removed.', 'success');
        
    } catch (error) {
        console.error("Error deleting image:", error);
        if (window.showToast) window.showToast('Failed to remove image.', 'error');
    }
}


