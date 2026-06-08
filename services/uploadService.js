import { storage } from '../js/firebase-config.js';
import { ref, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";

export async function uploadImage(file, path) {
    const fileRef = ref(storage, path);
    const snapshot = await uploadBytes(fileRef, file);
    return await getDownloadURL(snapshot.ref);
}

export async function deleteImage(path) {
    if (!path || path === 'null') return;
    const fileRef = ref(storage, path);
    try {
        await deleteObject(fileRef);
    } catch (err) {
        console.warn("Could not delete from storage, might be already deleted or missing permissions.", err);
    }
}
