import { db } from '../js/firebase-config.js';
import { doc, getDoc, setDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const storeSettingsRef = doc(db, 'settings', 'store');
const globalSettingsRef = doc(db, 'settings', 'global');

export async function fetchStoreSettings(defaultSettings = {}) {
    const docSnap = await getDoc(storeSettingsRef);
    if (docSnap.exists()) {
        return { ...defaultSettings, ...docSnap.data() };
    } else {
        await setDoc(storeSettingsRef, defaultSettings);
        return defaultSettings;
    }
}

export async function updateStoreSettings(settingsObj) {
    return await updateDoc(storeSettingsRef, settingsObj);
}

export async function fetchGlobalSettings(defaultSettings = {}) {
    const docSnap = await getDoc(globalSettingsRef);
    if (docSnap.exists()) {
        return { ...defaultSettings, ...docSnap.data() };
    } else {
        await setDoc(globalSettingsRef, defaultSettings);
        return defaultSettings;
    }
}

export async function updateGlobalSettings(settingsObj) {
    return await updateDoc(globalSettingsRef, settingsObj);
}
