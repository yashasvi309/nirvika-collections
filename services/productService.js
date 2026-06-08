import { db } from '../js/firebase-config.js';
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

export async function fetchProducts() {
    try {
        const productsCol = collection(db, 'products');
        const productSnapshot = await getDocs(productsCol);
        return productSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
    } catch (error) {
        console.error("Error fetching products from Firebase: ", error);
        return [];
    }
}

export async function addProduct(productData) {
    const productsCol = collection(db, 'products');
    return await addDoc(productsCol, productData);
}

export async function updateProduct(productId, productData) {
    const productRef = doc(db, 'products', productId);
    return await updateDoc(productRef, productData);
}

export async function deleteProduct(productId) {
    const productRef = doc(db, 'products', productId);
    return await deleteDoc(productRef);
}
