// Professional Trading Dashboard - Custom JavaScript Enhancements

// Global variables
let lastPrices = {};
let animationQueue = [];
let isAnimating = false;

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', function() {
    initializeTradingDashboard();
    setupEventListeners();
    startAnimationLoop();
});

// Initialize trading dashboard features
function initializeTradingDashboard() {
    console.log('🚀 Initializing Professional Trading Dashboard');
    
    // Add custom classes to existing elements
    enhanceExistingElements();
    
    // Setup number animations
    setupNumberAnimations();
    
    // Setup chart enhancements
    setupChartEnhancements();
    
    // Setup connection status monitoring
    setupConnectionMonitoring();
    
    // Setup keyboard shortcuts
    setupKeyboardShortcuts();
}

// Enhance existing Dash elements with custom classes
function enhanceExistingElements() {
    // Add trading card classes to metric cards
    const metricCards = document.querySelectorAll('[data-dash-is-loading="false"] .card');
    metricCards.forEach(card => {
        if (card.textContent.includes('Bid')) {
            card.classList.add('metric-card', 'bid');
        } else if (card.textContent.includes('Ask')) {
            card.classList.add('metric-card', 'ask');
        } else if (card.textContent.includes('Spread')) {
            card.classList.add('metric-card', 'spread');
        } else {
            card.classList.add('metric-card', 'status');
        }
    });
    
    // Add trading card class to chart containers
    const chartContainers = document.querySelectorAll('.dash-graph');
    chartContainers.forEach(container => {
        container.classList.add('chart-container');
    });
}

// Setup number animations for price changes
function setupNumberAnimations() {
    const observer = new MutationObserver(function(mutations) {
        mutations.forEach(function(mutation) {
            if (mutation.type === 'childList' || mutation.type === 'characterData') {
                mutation.addedNodes.forEach(function(node) {
                    if (node.nodeType === Node.TEXT_NODE || node.nodeType === Node.ELEMENT_NODE) {
                        animatePriceChanges(node);
                    }
                });
            }
        });
    });
    
    observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
    });
}

// Animate price changes with flash effects
function animatePriceChanges(element) {
    const text = element.textContent || element.innerText;
    const priceMatch = text.match(/\$?([\d,]+\.?\d*)/);
    
    if (priceMatch) {
        const currentPrice = parseFloat(priceMatch[1].replace(/,/g, ''));
        const elementId = getElementId(element);
        
        if (elementId && lastPrices[elementId] !== undefined) {
            const lastPrice = lastPrices[elementId];
            
            if (currentPrice > lastPrice) {
                flashElement(element, 'bid');
            } else if (currentPrice < lastPrice) {
                flashElement(element, 'ask');
            }
        }
        
        lastPrices[elementId] = currentPrice;
    }
}

// Flash element with color based on price direction
function flashElement(element, direction) {
    const originalClass = element.className;
    element.classList.add('flash-' + direction);
    
    setTimeout(() => {
        element.classList.remove('flash-' + direction);
    }, 500);
}

// Get element ID for tracking
function getElementId(element) {
    let current = element;
    while (current && current !== document.body) {
        if (current.id) return current.id;
        current = current.parentElement;
    }
    return null;
}

// Setup chart enhancements
function setupChartEnhancements() {
    // Add custom styling to Plotly charts
    const charts = document.querySelectorAll('.js-plotly-plot');
    charts.forEach(chart => {
        // Add custom CSS classes
        chart.classList.add('trading-chart');
        
        // Add hover effects
        chart.addEventListener('mouseenter', function() {
            this.style.transform = 'scale(1.02)';
            this.style.transition = 'transform 0.3s ease';
        });
        
        chart.addEventListener('mouseleave', function() {
            this.style.transform = 'scale(1)';
        });
    });
}

// Setup connection status monitoring
function setupConnectionMonitoring() {
    // Monitor for connection status changes
    const connectionElements = document.querySelectorAll('[id*="connection"]');
    connectionElements.forEach(element => {
        const observer = new MutationObserver(function(mutations) {
            mutations.forEach(function(mutation) {
                if (mutation.type === 'childList' || mutation.type === 'characterData') {
                    updateConnectionStatus(element);
                }
            });
        });
        
        observer.observe(element, {
            childList: true,
            subtree: true,
            characterData: true
        });
    });
}

// Update connection status styling
function updateConnectionStatus(element) {
    const text = element.textContent || element.innerText;
    
    element.className = 'connection-status';
    
    if (text.includes('🟢') || text.includes('Connected')) {
        element.classList.add('connected');
    } else if (text.includes('🟡') || text.includes('Connecting')) {
        element.classList.add('connecting');
    } else if (text.includes('🔴') || text.includes('Disconnected')) {
        element.classList.add('disconnected');
    }
}

// Setup keyboard shortcuts
function setupKeyboardShortcuts() {
    document.addEventListener('keydown', function(event) {
        // Alt + 1: Focus on order book
        if (event.altKey && event.key === '1') {
            event.preventDefault();
            focusOrderBook();
        }
        
        // Alt + 2: Focus on charts
        if (event.altKey && event.key === '2') {
            event.preventDefault();
            focusCharts();
        }
        
        // Alt + 3: Focus on trade feed
        if (event.altKey && event.key === '3') {
            event.preventDefault();
            focusTradeFeed();
        }
        
        // Escape: Clear any active alerts
        if (event.key === 'Escape') {
            clearAlerts();
        }
    });
}

// Focus functions for keyboard shortcuts
function focusOrderBook() {
    const orderBook = document.querySelector('.order-book-ladder');
    if (orderBook) {
        orderBook.scrollIntoView({ behavior: 'smooth', block: 'center' });
        orderBook.style.boxShadow = '0 0 20px rgba(0, 212, 255, 0.5)';
        setTimeout(() => {
            orderBook.style.boxShadow = '';
        }, 2000);
    }
}

function focusCharts() {
    const charts = document.querySelectorAll('.chart-container');
    charts.forEach(chart => {
        chart.scrollIntoView({ behavior: 'smooth', block: 'center' });
        chart.style.boxShadow = '0 0 20px rgba(0, 212, 255, 0.5)';
        setTimeout(() => {
            chart.style.boxShadow = '';
        }, 2000);
    });
}

function focusTradeFeed() {
    const tradeFeed = document.querySelector('.trade-feed');
    if (tradeFeed) {
        tradeFeed.scrollIntoView({ behavior: 'smooth', block: 'center' });
        tradeFeed.style.boxShadow = '0 0 20px rgba(0, 212, 255, 0.5)';
        setTimeout(() => {
            tradeFeed.style.boxShadow = '';
        }, 2000);
    }
}

// Clear any active alerts
function clearAlerts() {
    const alerts = document.querySelectorAll('.alert-banner');
    alerts.forEach(alert => {
        alert.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => {
            alert.remove();
        }, 300);
    });
}

// Setup event listeners
function setupEventListeners() {
    // Add click effects to metric cards
    document.addEventListener('click', function(event) {
        const metricCard = event.target.closest('.metric-card');
        if (metricCard) {
            addClickEffect(metricCard);
        }
    });
    
    // Add hover effects to trading cards
    document.addEventListener('mouseenter', function(event) {
        const tradingCard = event.target.closest('.trading-card');
        if (tradingCard) {
            tradingCard.style.transform = 'translateY(-2px)';
        }
    }, true);
    
    document.addEventListener('mouseleave', function(event) {
        const tradingCard = event.target.closest('.trading-card');
        if (tradingCard) {
            tradingCard.style.transform = 'translateY(0)';
        }
    }, true);
}

// Add click effect to elements
function addClickEffect(element) {
    element.style.transform = 'scale(0.95)';
    setTimeout(() => {
        element.style.transform = '';
    }, 150);
}

// Start animation loop for continuous effects
function startAnimationLoop() {
    setInterval(() => {
        updateAnimations();
    }, 100);
}

// Update animations
function updateAnimations() {
    if (animationQueue.length > 0 && !isAnimating) {
        isAnimating = true;
        const animation = animationQueue.shift();
        animation();
        setTimeout(() => {
            isAnimating = false;
        }, 100);
    }
}

// Add animation to queue
function queueAnimation(animation) {
    animationQueue.push(animation);
}

// Smooth scroll to element
function smoothScrollTo(element, offset = 0) {
    const elementPosition = element.offsetTop - offset;
    window.scrollTo({
        top: elementPosition,
        behavior: 'smooth'
    });
}

// Show toast notification
function showToast(message, type = 'info', duration = 3000) {
    const toast = document.createElement('div');
    toast.className = `alert-banner ${type}`;
    toast.innerHTML = `
        <div style="display: flex; align-items: center; gap: 8px;">
            <div class="connection-indicator ${type}"></div>
            <span>${message}</span>
        </div>
    `;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, duration);
}

// Format numbers with proper formatting
function formatNumber(num, decimals = 2) {
    if (num >= 1000000) {
        return (num / 1000000).toFixed(decimals) + 'M';
    } else if (num >= 1000) {
        return (num / 1000).toFixed(decimals) + 'K';
    }
    return num.toFixed(decimals);
}

// Format price with proper currency formatting
function formatPrice(price, currency = '$') {
    return currency + formatNumber(price, 2);
}

// Calculate percentage change
function calculatePercentageChange(oldPrice, newPrice) {
    if (oldPrice === 0) return 0;
    return ((newPrice - oldPrice) / oldPrice) * 100;
}

// Get color based on value change
function getChangeColor(change) {
    if (change > 0) return 'var(--color-bid)';
    if (change < 0) return 'var(--color-ask)';
    return 'var(--text-muted)';
}

// Debounce function for performance
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Throttle function for performance
function throttle(func, limit) {
    let inThrottle;
    return function() {
        const args = arguments;
        const context = this;
        if (!inThrottle) {
            func.apply(context, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

// Add CSS animations dynamically
function addDynamicStyles() {
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideOutRight {
            from { transform: translateX(0); opacity: 1; }
            to { transform: translateX(100%); opacity: 0; }
        }
        
        .flash-bid {
            animation: flashGreen 0.5s ease;
        }
        
        .flash-ask {
            animation: flashRed 0.5s ease;
        }
        
        .trading-chart {
            transition: transform 0.3s ease;
        }
        
        .trading-chart:hover {
            transform: scale(1.02);
        }
    `;
    document.head.appendChild(style);
}

// Initialize dynamic styles
addDynamicStyles();

// Export functions for global use
window.TradingDashboard = {
    showToast,
    formatNumber,
    formatPrice,
    calculatePercentageChange,
    getChangeColor,
    smoothScrollTo,
    queueAnimation,
    debounce,
    throttle
};

// Performance monitoring
function monitorPerformance() {
    if (window.performance && window.performance.memory) {
        const memory = window.performance.memory;
        console.log('Memory Usage:', {
            used: Math.round(memory.usedJSHeapSize / 1048576) + ' MB',
            total: Math.round(memory.totalJSHeapSize / 1048576) + ' MB',
            limit: Math.round(memory.jsHeapSizeLimit / 1048576) + ' MB'
        });
    }
}

// Monitor performance every 30 seconds
setInterval(monitorPerformance, 30000);

console.log('✅ Professional Trading Dashboard JavaScript loaded successfully');
