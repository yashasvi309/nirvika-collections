import { db } from './firebase-config.js';
import { doc, getDoc, setDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// DOM Elements
const settingsForm = document.getElementById('settings-form');
const inputStoreName = document.getElementById('s-storename');
const inputGst = document.getElementById('s-gst');
const inputWhatsapp = document.getElementById('s-whatsapp');
const inputCurrency = document.getElementById('s-currency');
const inputDelivery = document.getElementById('s-delivery');
const inputLowStock = document.getElementById('s-lowstock');
const overlay = document.getElementById('overlay-settings');
const btnSave = document.getElementById('btn-save-settings');

// Firestore Reference
// We store store-level configurations in 'settings/store'
const storeSettingsRef = doc(db, 'settings', 'store');

// Default State
let currentSettings = {
    storeName: 'Nirvika Jewelry',
    gstNumber: '',
    whatsappNumber: '+910000000000',
    currencySymbol: '₹',
    deliveryCharges: 0,
    lowStockThreshold: 10
};

window.initSettings = async function() {
    await fetchSettings();
    setupEventListeners();
};

async function fetchSettings() {
    try {
        const docSnap = await getDoc(storeSettingsRef);
        if (docSnap.exists()) {
            currentSettings = { ...currentSettings, ...docSnap.data() };
        } else {
            // First time setup: push defaults to Firestore
            await setDoc(storeSettingsRef, currentSettings);
        }
        populateForm();
    } catch (error) {
        console.error("Error fetching store settings:", error);
        if (window.showToast) window.showToast("Failed to load settings from server.", "error");
    }
}

function populateForm() {
    inputStoreName.value = currentSettings.storeName || '';
    inputGst.value = currentSettings.gstNumber || '';
    inputWhatsapp.value = currentSettings.whatsappNumber || '';
    inputCurrency.value = currentSettings.currencySymbol || '₹';
    inputDelivery.value = currentSettings.deliveryCharges !== undefined ? currentSettings.deliveryCharges : 0;
    inputLowStock.value = currentSettings.lowStockThreshold !== undefined ? currentSettings.lowStockThreshold : 10;
}

function setupEventListeners() {
    settingsForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        // Validation
        const storeName = inputStoreName.value.trim();
        const whatsapp = inputWhatsapp.value.trim();
        const currency = inputCurrency.value.trim();
        const delivery = parseFloat(inputDelivery.value);
        const lowStock = parseInt(inputLowStock.value, 10);
        
        if (!storeName) return showError("Store Name is required.");
        if (!whatsapp) return showError("WhatsApp Number is required.");
        if (!currency) return showError("Currency Symbol is required.");
        if (isNaN(delivery) || delivery < 0) return showError("Delivery charges must be 0 or greater.");
        if (isNaN(lowStock) || lowStock < 1) return showError("Low stock threshold must be at least 1.");
        
        // Basic WhatsApp format validation (requires a plus and digits)
        const waRegex = /^\+?[0-9\s-]+$/;
        if (!waRegex.test(whatsapp)) {
            return showError("Please enter a valid WhatsApp number format.");
        }
        
        const newSettings = {
            storeName: storeName,
            gstNumber: inputGst.value.trim(),
            whatsappNumber: whatsapp,
            currencySymbol: currency,
            deliveryCharges: delivery,
            lowStockThreshold: lowStock
        };
        
        await saveSettings(newSettings);
    });
}

async function saveSettings(settingsObj) {
    btnSave.disabled = true;
    overlay.classList.add('active');
    
    try {
        await updateDoc(storeSettingsRef, settingsObj);
        currentSettings = { ...currentSettings, ...settingsObj };
        
        if (window.showToast) window.showToast('Settings saved successfully.', 'success');
        
        // You might want to update local storage if you rely on it synchronously on the client side
        // localStorage.setItem('storeSettings', JSON.stringify(currentSettings));
        
    } catch (error) {
        console.error("Error saving settings:", error);
        if (window.showToast) window.showToast('Failed to save settings.', 'error');
    } finally {
        btnSave.disabled = false;
        overlay.classList.remove('active');
    }
}

function showError(msg) {
    if (window.showToast) {
        window.showToast(msg, 'error');
    } else {
        alert(msg);
    }
}


