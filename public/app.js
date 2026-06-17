// State Management
let allEntries = [];
let selectedCategory = 'all';
let searchQuery = '';
let activeTweetData = null;

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const lastFetchedText = document.getElementById('last-fetched-text');
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMsg = document.getElementById('error-msg');
const retryBtn = document.getElementById('retry-btn');
const feedList = document.getElementById('feed-list');
const emptyState = document.getElementById('empty-state');
const categoryFilters = document.getElementById('category-filters');
const searchInput = document.getElementById('search-input');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const closeModalBtn = document.getElementById('close-modal');
const tweetTextarea = document.getElementById('tweet-textarea');
const charProgress = document.getElementById('char-progress');
const charCountText = document.getElementById('char-count-text');
const sendTweetBtn = document.getElementById('send-tweet-btn');
const tweetPreviewText = document.getElementById('tweet-preview-text');

// SVG Ring Circumference (radius = 12)
const RING_CIRCUMFERENCE = 2 * Math.PI * 12;
charProgress.style.strokeDasharray = `${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  fetchReleaseNotes();
});

function setupEventListeners() {
  refreshBtn.addEventListener('click', fetchReleaseNotes);
  retryBtn.addEventListener('click', fetchReleaseNotes);
  
  // Category Filter clicks
  categoryFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-btn');
    if (!btn) return;
    
    // Toggle active classes
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    
    selectedCategory = btn.dataset.category;
    renderFeed();
  });
  
  // Search input typing
  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value.toLowerCase().trim();
    renderFeed();
  });
  
  // Modal listeners
  closeModalBtn.addEventListener('click', closeTweetModal);
  tweetModal.addEventListener('click', (e) => {
    if (e.target === tweetModal) closeTweetModal();
  });
  
  tweetTextarea.addEventListener('input', handleComposerInput);
  sendTweetBtn.addEventListener('click', publishTweet);
}

// Fetch Release Notes from Express Server
async function fetchReleaseNotes() {
  setLoading(true);
  try {
    const response = await fetch('/api/release-notes');
    const result = await response.json();
    
    if (result.success && result.data) {
      allEntries = result.data;
      updateLastFetchedTime();
      updateCategoryCounts();
      renderFeed();
      setError(false);
    } else {
      throw new Error(result.error || 'Server returned invalid response structure.');
    }
  } catch (err) {
    console.error('Fetch error:', err);
    errorMsg.textContent = err.message || 'An error occurred while connecting to the backend.';
    setError(true);
  } finally {
    setLoading(false);
  }
}

// UI State Toggles
function setLoading(isLoading) {
  if (isLoading) {
    refreshBtn.disabled = true;
    refreshIcon.classList.add('spinning');
    loadingState.classList.remove('hidden');
    feedList.classList.add('hidden');
    errorState.classList.add('hidden');
    emptyState.classList.add('hidden');
  } else {
    refreshBtn.disabled = false;
    refreshIcon.classList.remove('spinning');
    loadingState.classList.add('hidden');
  }
}

function setError(hasError) {
  if (hasError) {
    errorState.classList.remove('hidden');
    feedList.classList.add('hidden');
    emptyState.classList.add('hidden');
  } else {
    errorState.classList.add('hidden');
    feedList.classList.remove('hidden');
  }
}

function updateLastFetchedTime() {
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  lastFetchedText.textContent = `Last synced: ${timeStr}`;
}

// Calculate and show counts for each category
function updateCategoryCounts() {
  let counts = { all: 0, feature: 0, announcement: 0, issue: 0, general: 0 };
  
  allEntries.forEach(entry => {
    entry.updates.forEach(update => {
      counts.all++;
      const cat = update.type.toLowerCase();
      if (counts.hasOwnProperty(cat)) {
        counts[cat]++;
      } else {
        counts.general++; // Default mapping
      }
    });
  });
  
  document.getElementById('count-all').textContent = counts.all;
  document.getElementById('count-feature').textContent = counts.feature;
  document.getElementById('count-announcement').textContent = counts.announcement;
  document.getElementById('count-issue').textContent = counts.issue;
  document.getElementById('count-general').textContent = counts.general;
}

// Filter and Render Feed
function renderFeed() {
  feedList.innerHTML = '';
  let matchCount = 0;

  allEntries.forEach((entry, entryIdx) => {
    // Filter updates for this entry
    const filteredUpdates = entry.updates.filter(update => {
      // 1. Category check
      const typeLower = update.type.toLowerCase();
      let matchesCategory = false;
      if (selectedCategory === 'all') {
        matchesCategory = true;
      } else if (selectedCategory === 'general') {
        // Map other unrecognized categories to General
        matchesCategory = (typeLower !== 'feature' && typeLower !== 'announcement' && typeLower !== 'issue');
      } else {
        matchesCategory = (typeLower === selectedCategory);
      }

      // 2. Search query check (matches date or content)
      const matchesSearch = !searchQuery || 
                            entry.date.toLowerCase().includes(searchQuery) || 
                            update.type.toLowerCase().includes(searchQuery) ||
                            update.text.toLowerCase().includes(searchQuery);

      return matchesCategory && matchesSearch;
    });

    if (filteredUpdates.length > 0) {
      // Create Date Section
      const dateSection = document.createElement('div');
      dateSection.className = 'date-section';

      const dateHeader = document.createElement('div');
      dateHeader.className = 'date-header';
      dateHeader.innerHTML = `<span>${entry.date}</span>`;
      dateSection.appendChild(dateHeader);

      // Create cards for each update
      filteredUpdates.forEach((update, updateIdx) => {
        matchCount++;
        const card = document.createElement('div');
        card.className = 'update-card';
        
        // Define accent color based on category
        const typeLower = update.type.toLowerCase();
        let cssColor = 'var(--color-primary)';
        if (typeLower === 'feature') cssColor = 'var(--color-feature-dot)';
        else if (typeLower === 'announcement') cssColor = 'var(--color-announcement-dot)';
        else if (typeLower === 'issue') cssColor = 'var(--color-issue-dot)';
        else cssColor = 'var(--color-general-dot)';
        
        card.style.setProperty('--card-accent-color', cssColor);

        // Header Row
        const headerRow = document.createElement('div');
        headerRow.className = 'card-header-row';
        
        // Category Badge
        const badge = document.createElement('span');
        badge.className = `badge badge-${typeLower === 'feature' || typeLower === 'announcement' || typeLower === 'issue' ? typeLower : 'general'}`;
        badge.textContent = update.type;

        // Meta info
        const meta = document.createElement('div');
        meta.className = 'card-meta';
        if (entry.link) {
          meta.innerHTML = `<a href="${entry.link}" target="_blank" rel="noopener noreferrer">Source <i class="fa-solid fa-arrow-up-right-from-square"></i></a>`;
        }

        headerRow.appendChild(badge);
        headerRow.appendChild(meta);
        card.appendChild(headerRow);

        // Body content
        const body = document.createElement('div');
        body.className = 'card-body';
        body.innerHTML = update.html;
        card.appendChild(body);

        // Actions (Tweet Button)
        const actions = document.createElement('div');
        actions.className = 'card-actions';
        
        const tweetBtn = document.createElement('button');
        tweetBtn.className = 'btn btn-tweet';
        tweetBtn.innerHTML = `<i class="fa-brands fa-x-twitter"></i> Tweet Update`;
        
        // Hook up Tweet drafter
        tweetBtn.addEventListener('click', () => {
          openTweetModal({
            date: entry.date,
            link: entry.link,
            type: update.type,
            text: update.text
          });
        });

        actions.appendChild(tweetBtn);
        card.appendChild(actions);

        dateSection.appendChild(card);
      });

      feedList.appendChild(dateSection);
    }
  });

  // Empty state check
  if (matchCount === 0) {
    feedList.classList.add('hidden');
    emptyState.classList.remove('hidden');
  } else {
    feedList.classList.remove('hidden');
    emptyState.classList.add('hidden');
  }
}

// Tweet Drafter Modal Actions
function openTweetModal(data) {
  activeTweetData = data;
  
  // Format draft text
  // Template: BigQuery [Type] - [Date]\n\n[CleanText truncated]\n\nRead more: [Link]
  const header = `BigQuery ${data.type} (${data.date})\n\n`;
  const footer = data.link ? `\n\nRead more: ${data.link}` : '';
  
  // Max text length for body details to fit in 280 chars
  const availableLength = 280 - header.length - footer.length;
  
  let bodyText = data.text;
  if (bodyText.length > availableLength) {
    bodyText = bodyText.substring(0, availableLength - 3) + '...';
  }
  
  const initialTweetText = `${header}${bodyText}${footer}`;
  
  tweetTextarea.value = initialTweetText;
  updateComposerUI(initialTweetText.length);
  
  // Show Modal
  tweetModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden'; // Lock background scroll
  
  // Focus textarea
  setTimeout(() => tweetTextarea.focus(), 100);
}

function closeTweetModal() {
  tweetModal.classList.add('hidden');
  document.body.style.overflow = ''; // Restore scroll
  activeTweetData = null;
}

function handleComposerInput() {
  const currentLength = tweetTextarea.value.length;
  updateComposerUI(currentLength);
}

function updateComposerUI(length) {
  const remaining = 280 - length;
  charCountText.textContent = remaining;
  
  // Update Live Preview
  tweetPreviewText.innerHTML = formatTweetTextForPreview(tweetTextarea.value);

  // Math for SVG circle progress
  const percentage = Math.min(length / 280, 1);
  const strokeOffset = RING_CIRCUMFERENCE - (percentage * RING_CIRCUMFERENCE);
  charProgress.style.strokeDashoffset = strokeOffset;

  // Visual status indicators
  if (remaining < 0) {
    // Exceeded limit
    charProgress.style.stroke = '#ef4444'; // Red
    charCountText.style.color = '#ef4444';
    sendTweetBtn.disabled = true;
    sendTweetBtn.style.opacity = '0.5';
    sendTweetBtn.style.pointerEvents = 'none';
  } else if (remaining <= 20) {
    // Warning state
    charProgress.style.stroke = '#f59e0b'; // Amber
    charCountText.style.color = '#f59e0b';
    sendTweetBtn.disabled = false;
    sendTweetBtn.style.opacity = '1';
    sendTweetBtn.style.pointerEvents = 'auto';
  } else {
    // Normal state
    charProgress.style.stroke = '#1d9bf0'; // Twitter Blue
    charCountText.style.color = 'var(--text-secondary)';
    sendTweetBtn.disabled = false;
    sendTweetBtn.style.opacity = '1';
    sendTweetBtn.style.pointerEvents = 'auto';
  }
}

// Formats text to look like a real Tweet (highlights links)
function formatTweetTextForPreview(text) {
  // Regex to match URLs
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  
  // Escape HTML tags to prevent XSS in preview rendering
  let escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
    
  // Replace links with blue anchor tags
  return escaped.replace(urlRegex, (url) => {
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`;
  });
}

function publishTweet() {
  const tweetText = tweetTextarea.value;
  if (tweetText.length > 280) return;
  
  // Open Twitter Web Intent
  const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
  window.open(twitterIntentUrl, '_blank');
  
  closeTweetModal();
}
