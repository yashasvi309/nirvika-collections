import { db } from './firebase-config.js';
import { collection, getDocs, doc, deleteDoc, updateDoc, query, orderBy } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { formatPrice } from './app.js';

// DOM Elements
const ordersTableBody = document.querySelector('#orders-table tbody');
const searchInput = document.getElementById('search-order');
const filterStatus = document.getElementById('filter-status');
const exportCsvBtn = document.getElementById('export-csv-btn');

// Modal Elements
const modal = document.getElementById('order-modal');
const closeModalBtn = document.getElementById('close-modal');
const modalOrderId = document.getElementById('modal-order-id');
const modalCustomerName = document.getElementById('modal-customer-name');
const modalCustomerPhone = document.getElementById('modal-customer-phone');
const modalCustomerAddress = document.getElementById('modal-customer-address');
const modalOrderDate = document.getElementById('modal-order-date');
const modalOrderStatus = document.getElementById('modal-order-status');
const modalOrderNotes = document.getElementById('modal-order-notes');
const modalOrderItems = document.getElementById('modal-order-items');
const modalTotalAmount = document.getElementById('modal-total-amount');

// Action Buttons
const btnSaveStatus = document.getElementById('btn-save-status');
const btnWhatsapp = document.getElementById('btn-whatsapp');
const btnWaConfirm = document.getElementById('btn-wa-confirm');
const btnWaShipping = document.getElementById('btn-wa-shipping');
const btnPrintInvoice = document.getElementById('btn-print-invoice');
const btnDeleteOrder = document.getElementById('btn-delete-order');

let orders = [];
let currentViewingOrder = null;

// Initialize Orders Dashboard
window.initOrders = async function() {
    await fetchOrders();
    setupEventListeners();
};

async function fetchOrders() {
    try {
        ordersTableBody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 20px;">Loading orders...</td></tr>';
        
        const ordersRef = collection(db, 'orders');
        const q = query(ordersRef, orderBy('timestamp', 'desc'));
        const querySnapshot = await getDocs(q);
        
        orders = [];
        querySnapshot.forEach((doc) => {
            orders.push({ id: doc.id, ...doc.data() });
        });
        
        renderOrdersTable();
    } catch (error) {
        console.error("Error fetching orders:", error);
        // Fallback for missing index or other errors
        try {
            const querySnapshot = await getDocs(collection(db, 'orders'));
            orders = [];
            querySnapshot.forEach((doc) => {
                orders.push({ id: doc.id, ...doc.data() });
            });
            // Manual sort if index fails
            orders.sort((a, b) => {
                const dateA = a.timestamp?.seconds || 0;
                const dateB = b.timestamp?.seconds || 0;
                return dateB - dateA;
            });
            renderOrdersTable();
        } catch (e) {
            console.error("Critical error fetching orders:", e);
            ordersTableBody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 20px; color: var(--danger);">Failed to load orders.</td></tr>';
        }
    }
}

function renderOrdersTable() {
    const searchTerm = searchInput.value.toLowerCase();
    const statusFilter = filterStatus.value;
    
    let filteredOrders = orders.filter(order => {
        const matchesSearch = 
            (order.orderId && order.orderId.toLowerCase().includes(searchTerm)) ||
            (order.customerName && order.customerName.toLowerCase().includes(searchTerm)) ||
            (order.phoneNumber && order.phoneNumber.toLowerCase().includes(searchTerm));
            
        const matchesStatus = statusFilter === 'All' || order.status === statusFilter;
        
        return matchesSearch && matchesStatus;
    });
    
    ordersTableBody.innerHTML = '';
    
    if (filteredOrders.length === 0) {
        ordersTableBody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 20px;">No orders found matching criteria.</td></tr>';
        return;
    }
    
    filteredOrders.forEach(order => {
        const tr = document.createElement('tr');
        
        const date = order.timestamp ? new Date(order.timestamp.seconds * 1000).toLocaleString() : 'N/A';
        const status = order.status || 'Pending';
        
        let badgeClass = 'badge-pending';
        if (status === 'Confirmed' || status === 'Packed') badgeClass = 'badge-processing';
        if (status === 'Shipped') badgeClass = 'badge-processing'; // Might want a separate color
        if (status === 'Delivered') badgeClass = 'badge-completed';
        if (status === 'Cancelled') badgeClass = 'badge-cancelled';
        
        tr.innerHTML = `
            <td><strong>#${order.orderId || order.id.substring(0, 8).toUpperCase()}</strong></td>
            <td style="color: var(--text-secondary); font-size: 13px;">${date}</td>
            <td>
                <div>${order.customerName || 'Unknown'}</div>
                <div style="font-size: 12px; color: var(--text-secondary);">${order.phoneNumber || ''}</div>
            </td>
            <td><strong>${formatPrice(order.totalAmount || 0)}</strong></td>
            <td><span class="badge ${badgeClass}">${status}</span></td>
            <td>
                <button class="btn btn-outline btn-sm view-order-btn" data-id="${order.id}" style="padding: 5px 10px; font-size: 12px;">View</button>
            </td>
        `;
        
        ordersTableBody.appendChild(tr);
    });
    
    // Add event listeners to view buttons
    document.querySelectorAll('.view-order-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.target.getAttribute('data-id');
            openOrderModal(id);
        });
    });
}

function setupEventListeners() {
    searchInput.addEventListener('input', renderOrdersTable);
    filterStatus.addEventListener('change', renderOrdersTable);
    
    closeModalBtn.addEventListener('click', () => {
        modal.classList.remove('open');
    });
    
    // Close modal on outside click
    window.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.remove('open');
        }
    });
    
    exportCsvBtn.addEventListener('click', exportToCSV);
    
    // Modal Actions
    btnSaveStatus.addEventListener('click', updateOrderStatus);
    btnDeleteOrder.addEventListener('click', deleteCurrentOrder);
    btnPrintInvoice.addEventListener('click', () => window.print());
    
    btnWhatsapp.addEventListener('click', () => openWhatsApp(''));
    btnWaConfirm.addEventListener('click', () => {
        if (!currentViewingOrder) return;
        const msg = `Hello ${currentViewingOrder.customerName}, your order #${currentViewingOrder.orderId || currentViewingOrder.id.substring(0, 8)} has been confirmed and is being processed. Thank you for shopping with Nirvika!`;
        openWhatsApp(msg);
    });
    btnWaShipping.addEventListener('click', () => {
        if (!currentViewingOrder) return;
        const msg = `Hello ${currentViewingOrder.customerName}, great news! Your order #${currentViewingOrder.orderId || currentViewingOrder.id.substring(0, 8)} has been shipped and is on its way to you.`;
        openWhatsApp(msg);
    });
}

function openOrderModal(id) {
    const order = orders.find(o => o.id === id);
    if (!order) return;
    
    currentViewingOrder = order;
    
    const displayId = order.orderId || order.id.substring(0, 8).toUpperCase();
    modalOrderId.textContent = `Order #${displayId}`;
    
    modalCustomerName.textContent = order.customerName || 'N/A';
    modalCustomerPhone.textContent = order.phoneNumber || 'N/A';
    modalCustomerAddress.textContent = order.address || 'N/A';
    
    const date = order.timestamp ? new Date(order.timestamp.seconds * 1000).toLocaleString() : 'N/A';
    modalOrderDate.textContent = date;
    
    modalOrderStatus.value = order.status || 'Pending';
    modalOrderNotes.textContent = order.notes || 'None';
    
    // Render Items
    modalOrderItems.innerHTML = '';
    const items = order.items || [];
    items.forEach(item => {
        const tr = document.createElement('tr');
        const price = item.discountPrice || item.price || 0;
        const subtotal = price * (item.quantity || 1);
        
        tr.innerHTML = `
            <td>
                <div style="font-weight: 500;">${item.name}</div>
                ${item.selectedSize ? `<div style="font-size: 12px; color: var(--text-secondary);">Size: ${item.selectedSize}</div>` : ''}
            </td>
            <td>${formatPrice(price)}</td>
            <td>${item.quantity || 1}</td>
            <td>${formatPrice(subtotal)}</td>
        `;
        modalOrderItems.appendChild(tr);
    });
    
    modalTotalAmount.textContent = formatPrice(order.totalAmount || 0);
    
    modal.classList.add('open');
}

async function updateOrderStatus() {
    if (!currentViewingOrder) return;
    
    const newStatus = modalOrderStatus.value;
    const oldBtnText = btnSaveStatus.textContent;
    btnSaveStatus.textContent = 'Saving...';
    btnSaveStatus.disabled = true;
    
    try {
        const orderRef = doc(db, 'orders', currentViewingOrder.id);
        await updateDoc(orderRef, { status: newStatus });
        
        // Update local state
        currentViewingOrder.status = newStatus;
        const index = orders.findIndex(o => o.id === currentViewingOrder.id);
        if (index !== -1) orders[index].status = newStatus;
        
        renderOrdersTable();
        
        if (window.showToast) window.showToast('Order status updated successfully.', 'success');
        else alert('Order status updated successfully.');
        
    } catch (error) {
        console.error("Error updating status:", error);
        if (window.showToast) window.showToast('Failed to update order status.', 'error');
        else alert('Failed to update order status.');
    } finally {
        btnSaveStatus.textContent = oldBtnText;
        btnSaveStatus.disabled = false;
    }
}

async function deleteCurrentOrder() {
    if (!currentViewingOrder) return;
    
    if (!confirm('Are you sure you want to delete this order? This action cannot be undone.')) {
        return;
    }
    
    const oldBtnText = btnDeleteOrder.textContent;
    btnDeleteOrder.textContent = 'Deleting...';
    btnDeleteOrder.disabled = true;
    
    try {
        const orderRef = doc(db, 'orders', currentViewingOrder.id);
        await deleteDoc(orderRef);
        
        // Remove from local state
        orders = orders.filter(o => o.id !== currentViewingOrder.id);
        renderOrdersTable();
        
        modal.classList.remove('open');
        
        if (window.showToast) window.showToast('Order deleted successfully.', 'success');
        else alert('Order deleted successfully.');
        
    } catch (error) {
        console.error("Error deleting order:", error);
        if (window.showToast) window.showToast('Failed to delete order.', 'error');
        else alert('Failed to delete order.');
    } finally {
        btnDeleteOrder.textContent = oldBtnText;
        btnDeleteOrder.disabled = false;
    }
}

function openWhatsApp(message) {
    if (!currentViewingOrder || !currentViewingOrder.phoneNumber) {
        alert("No phone number available for this order.");
        return;
    }
    
    // Clean phone number (remove any non-digit characters except +)
    let phone = currentViewingOrder.phoneNumber.replace(/[^\d+]/g, '');
    
    // Add country code if not present (assuming India +91 as default for this app context)
    if (!phone.startsWith('+')) {
        // If it starts with 0, remove it
        if (phone.startsWith('0')) phone = phone.substring(1);
        phone = '+91' + phone; 
    }
    
    // Remove '+' for wa.me link
    phone = phone.replace('+', '');
    
    let url = `https://wa.me/${phone}`;
    if (message) {
        url += `?text=${encodeURIComponent(message)}`;
    }
    
    window.open(url, '_blank');
}

function exportToCSV() {
    if (orders.length === 0) {
        alert("No orders to export.");
        return;
    }
    
    const headers = ["Order ID", "Date", "Customer Name", "Phone", "Address", "Total Amount", "Status", "Notes"];
    
    const csvRows = [];
    csvRows.push(headers.join(','));
    
    orders.forEach(order => {
        const date = order.timestamp ? new Date(order.timestamp.seconds * 1000).toLocaleString() : '';
        const id = order.orderId || order.id;
        const name = `"${(order.customerName || '').replace(/"/g, '""')}"`;
        const phone = `"${(order.phoneNumber || '').replace(/"/g, '""')}"`;
        const address = `"${(order.address || '').replace(/"/g, '""')}"`;
        const amount = order.totalAmount || 0;
        const status = order.status || 'Pending';
        const notes = `"${(order.notes || '').replace(/"/g, '""')}"`;
        
        csvRows.push([id, date, name, phone, address, amount, status, notes].join(','));
    });
    
    const csvData = csvRows.join('\n');
    const blob = new Blob([csvData], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.setAttribute('hidden', '');
    a.setAttribute('href', url);
    a.setAttribute('download', `orders_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}


