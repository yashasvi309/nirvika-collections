import { db, fetchProducts } from './firebase-config.js';
import { collection, getDocs, query, orderBy } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { formatPrice } from './app.js';

// DOM Elements
const statRevenue = document.getElementById('stat-revenue');
const statOrders = document.getElementById('stat-orders');
const statAov = document.getElementById('stat-aov');
const statItems = document.getElementById('stat-items');
const bestSellersList = document.getElementById('best-sellers-list');

const dateStart = document.getElementById('date-start');
const dateEnd = document.getElementById('date-end');
const datePreset = document.getElementById('date-preset');
const btnApplyFilters = document.getElementById('btn-apply-filters');

const btnExportSales = document.getElementById('btn-export-sales');
const btnExportProducts = document.getElementById('btn-export-products');

// Data State
let allOrders = [];
let allProducts = [];
let filteredOrders = [];

// Chart Instances
let salesChartInst = null;
let statusChartInst = null;
let categoryChartInst = null;

// Initialization
window.initAnalytics = async function() {
    try {
        // Set default dates (Last 30 days)
        const today = new Date();
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(today.getDate() - 30);
        
        dateEnd.valueAsDate = today;
        dateStart.valueAsDate = thirtyDaysAgo;
        datePreset.value = 'all'; // Default to all time on first load for maximum data visibility
        
        await loadData();
        applyFilters(true); // Initial application (all time if preset is all)
        
        setupEventListeners();
    } catch (error) {
        console.error("Error initializing analytics:", error);
    }
};

async function loadData() {
    // 1. Fetch Products
    allProducts = await fetchProducts();
    
    // 2. Fetch Orders
    allOrders = [];
    try {
        const ordersRef = collection(db, 'orders');
        const q = query(ordersRef, orderBy('timestamp', 'asc'));
        const snapshot = await getDocs(q);
        
        snapshot.forEach(doc => {
            const data = doc.data();
            // Convert timestamp to Date object for easier filtering
            let orderDate = new Date();
            if (data.timestamp && data.timestamp.seconds) {
                orderDate = new Date(data.timestamp.seconds * 1000);
            } else if (data.createdAt && data.createdAt.seconds) {
                orderDate = new Date(data.createdAt.seconds * 1000);
            }
            
            allOrders.push({
                id: doc.id,
                ...data,
                parsedDate: orderDate
            });
        });
    } catch (e) {
        console.error("Error fetching orders for analytics:", e);
        // Fallback fetch without orderby if index fails
        try {
            const snapshot = await getDocs(collection(db, 'orders'));
            snapshot.forEach(doc => {
                const data = doc.data();
                let orderDate = new Date();
                if (data.timestamp && data.timestamp.seconds) orderDate = new Date(data.timestamp.seconds * 1000);
                allOrders.push({ id: doc.id, ...data, parsedDate: orderDate });
            });
        } catch(err){}
    }
}

function setupEventListeners() {
    btnApplyFilters.addEventListener('click', () => applyFilters(false));
    
    datePreset.addEventListener('change', (e) => {
        const preset = e.target.value;
        const today = new Date();
        const start = new Date();
        
        if (preset === 'today') {
            start.setHours(0,0,0,0);
        } else if (preset === 'week') {
            start.setDate(today.getDate() - 7);
        } else if (preset === 'month') {
            start.setDate(1); // First of month
        } else if (preset === 'year') {
            start.setMonth(0, 1); // Jan 1st
        } else if (preset === 'all') {
            start.setFullYear(2020); // Arbitrary old date
        }
        
        dateStart.valueAsDate = start;
        dateEnd.valueAsDate = today;
        
        applyFilters(false);
    });
    
    btnExportSales.addEventListener('click', exportSalesCSV);
    btnExportProducts.addEventListener('click', exportProductsCSV);
}

function applyFilters(isInitialLoad) {
    let start, end;
    
    if (isInitialLoad && datePreset.value === 'all') {
        start = new Date('2000-01-01');
        end = new Date('2100-01-01');
    } else {
        start = new Date(dateStart.value);
        start.setHours(0, 0, 0, 0);
        
        end = new Date(dateEnd.value);
        end.setHours(23, 59, 59, 999);
    }
    
    filteredOrders = allOrders.filter(o => o.parsedDate >= start && o.parsedDate <= end);
    
    updateDashboard();
}

function updateDashboard() {
    calculateSummaryStats();
    updateCharts();
    renderBestSellers();
}

function calculateSummaryStats() {
    let revenue = 0;
    let items = 0;
    
    // Calculate total revenue from non-cancelled orders (or all, depending on business logic. Usually exclude cancelled)
    const validOrders = filteredOrders.filter(o => o.status !== 'Cancelled');
    
    validOrders.forEach(o => {
        revenue += o.totalAmount || o.total || 0;
        
        if (o.items && Array.isArray(o.items)) {
            o.items.forEach(item => {
                items += parseInt(item.quantity || 1, 10);
            });
        }
    });
    
    const aov = validOrders.length > 0 ? revenue / validOrders.length : 0;
    
    statRevenue.textContent = formatPrice(revenue);
    statOrders.textContent = validOrders.length;
    statAov.textContent = formatPrice(aov);
    statItems.textContent = items;
}

function updateCharts() {
    Chart.defaults.font.family = "'Work Sans', sans-serif";
    Chart.defaults.color = '#666';
    
    // 1. Sales Chart (Line)
    const salesData = aggregateSalesByDate();
    
    if (salesChartInst) salesChartInst.destroy();
    
    const ctxSales = document.getElementById('salesChart').getContext('2d');
    salesChartInst = new Chart(ctxSales, {
        type: 'line',
        data: {
            labels: salesData.labels,
            datasets: [{
                label: 'Revenue (₹)',
                data: salesData.revenues,
                borderColor: '#111',
                backgroundColor: 'rgba(17, 17, 17, 0.1)',
                borderWidth: 2,
                tension: 0.3,
                fill: true,
                yAxisID: 'y'
            }, {
                label: 'Orders',
                data: salesData.orderCounts,
                borderColor: '#c9a15b',
                backgroundColor: 'transparent',
                borderWidth: 2,
                borderDash: [5, 5],
                tension: 0.3,
                yAxisID: 'y1'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false,
            },
            scales: {
                y: { type: 'linear', display: true, position: 'left' },
                y1: { type: 'linear', display: true, position: 'right', grid: { drawOnChartArea: false } }
            }
        }
    });
    
    // 2. Status Chart (Pie/Doughnut)
    const statusData = aggregateOrderStatus();
    
    if (statusChartInst) statusChartInst.destroy();
    const ctxStatus = document.getElementById('statusChart').getContext('2d');
    
    statusChartInst = new Chart(ctxStatus, {
        type: 'doughnut',
        data: {
            labels: statusData.labels,
            datasets: [{
                data: statusData.counts,
                backgroundColor: [
                    '#f39c12', // Pending
                    '#3498db', // Contacted
                    '#9b59b6', // Confirmed
                    '#e67e22', // Packed
                    '#1abc9c', // Shipped
                    '#2ecc71', // Delivered
                    '#e74c3c'  // Cancelled
                ],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'right' }
            }
        }
    });
    
    // 3. Category Chart (Bar)
    const categoryData = aggregateSalesByCategory();
    if (categoryChartInst) categoryChartInst.destroy();
    
    const ctxCat = document.getElementById('categoryChart').getContext('2d');
    categoryChartInst = new Chart(ctxCat, {
        type: 'bar',
        data: {
            labels: categoryData.labels,
            datasets: [{
                label: 'Items Sold',
                data: categoryData.counts,
                backgroundColor: '#c9a15b'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: { y: { beginAtZero: true } }
        }
    });
}

function aggregateSalesByDate() {
    const validOrders = filteredOrders.filter(o => o.status !== 'Cancelled');
    
    // Group by date string (YYYY-MM-DD)
    const grouped = {};
    
    validOrders.forEach(o => {
        const dateStr = o.parsedDate.toISOString().split('T')[0];
        if (!grouped[dateStr]) grouped[dateStr] = { rev: 0, count: 0 };
        
        grouped[dateStr].rev += (o.totalAmount || o.total || 0);
        grouped[dateStr].count += 1;
    });
    
    // Sort keys
    const sortedKeys = Object.keys(grouped).sort();
    
    return {
        labels: sortedKeys,
        revenues: sortedKeys.map(k => grouped[k].rev),
        orderCounts: sortedKeys.map(k => grouped[k].count)
    };
}

function aggregateOrderStatus() {
    const counts = {};
    const statuses = ['Pending', 'Contacted', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
    
    // Initialize
    statuses.forEach(s => counts[s] = 0);
    
    filteredOrders.forEach(o => {
        const s = o.status || 'Pending';
        if (counts[s] !== undefined) counts[s]++;
        else counts[s] = 1; // Catch any unexpected status
    });
    
    // Keep only labels that have > 0 counts or keep all standard ones
    const labels = Object.keys(counts);
    const data = labels.map(l => counts[l]);
    
    return { labels, counts: data };
}

function renderBestSellers() {
    // Tally up items sold
    const itemStats = {};
    
    const validOrders = filteredOrders.filter(o => o.status !== 'Cancelled');
    
    validOrders.forEach(o => {
        if (o.items && Array.isArray(o.items)) {
            o.items.forEach(item => {
                const id = item.id || item.productId;
                if (!id) return;
                
                if (!itemStats[id]) {
                    itemStats[id] = {
                        id: id,
                        name: item.name || 'Unknown Product',
                        qty: 0,
                        revenue: 0
                    };
                }
                
                const qty = parseInt(item.quantity || 1, 10);
                const price = parseFloat(item.discountPrice || item.price || 0);
                
                itemStats[id].qty += qty;
                itemStats[id].revenue += (qty * price);
            });
        }
    });
    
    // Convert to array and sort by quantity sold
    const sortedItems = Object.values(itemStats).sort((a, b) => b.qty - a.qty);
    
    bestSellersList.innerHTML = '';
    
    if (sortedItems.length === 0) {
        bestSellersList.innerHTML = '<li style="padding: 20px; text-align: center; color: var(--text-secondary);">No sales data available for this period.</li>';
        return;
    }
    
    // Render top 5
    sortedItems.slice(0, 5).forEach((item, index) => {
        const li = document.createElement('li');
        li.className = 'best-seller-item';
        
        let rankClass = '';
        if (index === 0) rankClass = 'top-1';
        if (index === 1) rankClass = 'top-2';
        if (index === 2) rankClass = 'top-3';
        
        li.innerHTML = `
            <div class="bs-rank ${rankClass}">${index + 1}</div>
            <div class="bs-info">
                <div class="bs-name">${item.name}</div>
                <div class="bs-sales">${item.qty} units sold</div>
            </div>
            <div class="bs-revenue">${formatPrice(item.revenue)}</div>
        `;
        
        bestSellersList.appendChild(li);
    });
}

function aggregateSalesByCategory() {
    const catStats = {};
    const validOrders = filteredOrders.filter(o => o.status !== 'Cancelled');
    
    validOrders.forEach(o => {
        if (o.items && Array.isArray(o.items)) {
            o.items.forEach(item => {
                const id = item.id || item.productId;
                
                // Find category from allProducts
                const product = allProducts.find(p => p.id === id);
                const category = product ? product.category : 'Uncategorized';
                
                if (!catStats[category]) catStats[category] = 0;
                catStats[category] += parseInt(item.quantity || 1, 10);
            });
        }
    });
    
    return {
        labels: Object.keys(catStats),
        counts: Object.values(catStats)
    };
}

// Export Functions
function exportSalesCSV() {
    if (filteredOrders.length === 0) return alert("No data to export.");
    
    const headers = ["Date", "Order ID", "Customer", "Amount", "Status", "Items Count"];
    const rows = [headers.join(',')];
    
    filteredOrders.forEach(o => {
        const date = o.parsedDate.toISOString().split('T')[0];
        const id = o.orderId || o.id;
        const cust = `"${(o.customerName || '').replace(/"/g, '""')}"`;
        const amt = o.totalAmount || o.total || 0;
        const status = o.status || 'Pending';
        const itemsCount = o.items ? o.items.length : 0;
        
        rows.push([date, id, cust, amt, status, itemsCount].join(','));
    });
    
    downloadCSV(rows.join('\n'), 'sales_report.csv');
}

function exportProductsCSV() {
    // Generate a report of all products with their current stock and total historical sales
    // This ignores the date filter and exports all-time stats
    
    const itemStats = {};
    allOrders.filter(o => o.status !== 'Cancelled').forEach(o => {
        if (o.items) {
            o.items.forEach(item => {
                const id = item.id || item.productId;
                if (!id) return;
                if (!itemStats[id]) itemStats[id] = 0;
                itemStats[id] += parseInt(item.quantity || 1, 10);
            });
        }
    });
    
    const headers = ["Product ID", "SKU", "Name", "Category", "Price", "Current Stock", "Total Units Sold"];
    const rows = [headers.join(',')];
    
    allProducts.forEach(p => {
        const id = p.id;
        const sku = `"${(p.sku || '').replace(/"/g, '""')}"`;
        const name = `"${(p.name || '').replace(/"/g, '""')}"`;
        const cat = `"${(p.category || '').replace(/"/g, '""')}"`;
        const price = p.discountPrice || p.price || 0;
        const stock = p.stock !== undefined ? p.stock : 'N/A';
        const sold = itemStats[id] || 0;
        
        rows.push([id, sku, name, cat, price, stock, sold].join(','));
    });
    
    downloadCSV(rows.join('\n'), 'products_report.csv');
}

function downloadCSV(csvData, filename) {
    const blob = new Blob([csvData], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('hidden', '');
    a.setAttribute('href', url);
    a.setAttribute('download', filename);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}


