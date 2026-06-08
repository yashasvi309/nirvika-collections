// js/dashboard.js
import { db, fetchProducts } from './firebase-config.js';
import { collection, getDocs, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { formatPrice } from './app.js';

// DOM Elements
const statRevenue = document.getElementById('stat-revenue');
const statOrders = document.getElementById('stat-orders');
const statProducts = document.getElementById('stat-products');
const statPending = document.getElementById('stat-pending');
const ordersTableBody = document.querySelector('#orders-table tbody');
const lowStockList = document.getElementById('low-stock-list');

// Initialize Dashboard
window.initDashboard = async function() {
    try {
        // 1. Fetch Products
        const products = await fetchProducts();
        
        // Update Products Stat
        if (statProducts) statProducts.textContent = products.length;

        // Populate Low Stock Widget (Simulating stock levels if not present)
        if (lowStockList) {
            lowStockList.innerHTML = '';
            // For demo purposes, we will treat items randomly as low stock if they don't have a stock field
            // Ideally, your Firestore products collection should have a `stock` number field.
            let lowStockItems = products.filter(p => p.stock !== undefined ? p.stock < 10 : Math.random() > 0.8);
            
            if (lowStockItems.length === 0) {
                lowStockList.innerHTML = '<li style="padding: 20px; text-align: center; color: var(--text-secondary);">All stock levels look good.</li>';
            } else {
                lowStockItems.slice(0, 5).forEach(item => {
                    const li = document.createElement('li');
                    li.className = 'low-stock-item';
                    const stockNum = item.stock !== undefined ? item.stock : Math.floor(Math.random() * 5) + 1;
                    
                    li.innerHTML = `
                        <img src="${item.image || 'https://via.placeholder.com/48'}" alt="${item.name}" class="low-stock-img">
                        <div class="low-stock-info">
                            <div class="low-stock-name">${item.name}</div>
                            <div style="font-size: 12px; color: var(--text-secondary);">Category: ${item.category}</div>
                        </div>
                        <div class="low-stock-qty">${stockNum} left</div>
                    `;
                    lowStockList.appendChild(li);
                });
            }
        }

        // 2. Fetch Orders
        let orders = [];
        try {
            const ordersRef = collection(db, 'orders');
            // In a real app, you might want to order by date: query(ordersRef, orderBy('createdAt', 'desc'), limit(10))
            const ordersSnap = await getDocs(ordersRef);
            orders = ordersSnap.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
        } catch (e) {
            console.log("Could not fetch orders (collection might not exist yet):", e);
        }

        // Calculate Revenue and Stats
        let totalRevenue = 0;
        let pendingCount = 0;

        orders.forEach(order => {
            totalRevenue += order.total || 0;
            if (order.status === 'pending' || order.status === 'Pending') pendingCount++;
        });

        // Update Order Stats
        if (statOrders) statOrders.textContent = orders.length;
        if (statRevenue) statRevenue.textContent = formatPrice(totalRevenue);
        if (statPending) statPending.textContent = pendingCount;

        // Populate Orders Table
        if (ordersTableBody) {
            ordersTableBody.innerHTML = '';
            
            if (orders.length === 0) {
                // If no real orders, show mock ones for visual design demo
                const mockOrders = [
                    { id: 'ORD-2026-001', customer: 'Rahul Sharma', date: 'May 11, 2026', status: 'Pending', total: 45000 },
                    { id: 'ORD-2026-002', customer: 'Priya Patel', date: 'May 10, 2026', status: 'Completed', total: 125000 },
                    { id: 'ORD-2026-003', customer: 'Ankit Desai', date: 'May 09, 2026', status: 'Cancelled', total: 12000 },
                    { id: 'ORD-2026-004', customer: 'Neha Singh', date: 'May 08, 2026', status: 'Completed', total: 85000 },
                ];
                
                mockOrders.forEach(renderOrderRow);
            } else {
                // Render top 5 real orders
                orders.slice(0, 5).forEach(order => {
                    const status = order.status || 'Pending';
                    const date = order.createdAt ? new Date(order.createdAt.seconds * 1000).toLocaleDateString() : 'Unknown Date';
                    renderOrderRow({
                        id: order.id.substring(0, 8).toUpperCase(),
                        customer: order.customerName || 'Guest User',
                        date: date,
                        status: status,
                        total: order.total || 0
                    });
                });
            }
        }

    } catch (error) {
        console.error("Dashboard Init Error:", error);
        window.showToast && window.showToast("Failed to load dashboard data.", "error");
    }
};

function renderOrderRow(order) {
    const tr = document.createElement('tr');
    
    let badgeClass = 'badge-pending';
    if (order.status.toLowerCase() === 'completed') badgeClass = 'badge-completed';
    if (order.status.toLowerCase() === 'cancelled') badgeClass = 'badge-cancelled';

    tr.innerHTML = `
        <td><strong>#${order.id}</strong></td>
        <td>${order.customer}</td>
        <td style="color: var(--text-secondary);">${order.date}</td>
        <td><span class="badge ${badgeClass}">${order.status}</span></td>
        <td><strong>${formatPrice(order.total)}</strong></td>
    `;
    
    ordersTableBody.appendChild(tr);
}

// If user is already authenticated (auth state didn't change just now), init dashboard immediately
// We rely on auth.js to call window.initDashboard() upon successful auth state resolution.
