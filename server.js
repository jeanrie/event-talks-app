const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

// Helper to parse the Atom XML feed
function parseFeed(xmlText) {
  const entries = [];
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
  let match;

  while ((match = entryRegex.exec(xmlText)) !== null) {
    const entryContent = match[1];
    
    // Extract Title (Date)
    const titleMatch = entryContent.match(/<title[^>]*>([\s\S]*?)<\/title>/);
    const date = titleMatch ? titleMatch[1].trim() : 'Unknown Date';

    // Extract Link
    const linkMatch = entryContent.match(/<link[^>]*href="([^"]*)"/);
    const link = linkMatch ? linkMatch[1] : '';

    // Extract Updated
    const updatedMatch = entryContent.match(/<updated[^>]*>([\s\S]*?)<\/updated>/);
    const updated = updatedMatch ? updatedMatch[1].trim() : '';

    // Extract CDATA Content
    const contentMatch = entryContent.match(/<content[^>]*>([\s\S]*?)<\/content>/);
    let htmlContent = '';
    if (contentMatch) {
      let rawContent = contentMatch[1];
      // Strip CDATA wrapper if present
      if (rawContent.includes('<![CDATA[')) {
        rawContent = rawContent.replace('<![CDATA[', '').replace(']]>', '');
      }
      htmlContent = rawContent.trim();
    }

    // Parse the individual updates within the HTML content
    // Typically structured as: <h3>Type</h3> <p>Content</p>
    const updates = [];
    const sections = htmlContent.split(/<h3>/i);
    
    for (let section of sections) {
      if (!section.trim()) continue;
      
      const parts = section.split(/<\/h3>/i);
      if (parts.length >= 2) {
        const type = parts[0].trim();
        const bodyHtml = parts.slice(1).join('</h3>').trim();
        
        // Clean up paragraph wrappers or generic HTML tags to extract clean plain text for sharing
        const cleanText = bodyHtml
          .replace(/<[^>]*>/g, '') // Strip HTML tags
          .replace(/\s+/g, ' ')    // Normalize whitespace
          .trim();

        updates.push({
          type: type, // Feature, Issue, Announcement, etc.
          html: bodyHtml,
          text: cleanText
        });
      }
    }

    // If no <h3> was found but there is content, wrap it as General
    if (updates.length === 0 && htmlContent) {
      const cleanText = htmlContent.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
      updates.push({
        type: 'General',
        html: htmlContent,
        text: cleanText
      });
    }

    entries.push({
      date,
      updated,
      link,
      updates
    });
  }

  return entries;
}

// API Endpoint to fetch release notes
app.get('/api/release-notes', async (req, res) => {
  try {
    const feedUrl = 'https://docs.cloud.google.com/feeds/bigquery-release-notes.xml';
    
    // Add a user-agent to bypass basic scrape blockers
    const response = await fetch(feedUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch release notes: ${response.statusText}`);
    }

    const xmlText = await response.text();
    const parsedData = parseFeed(xmlText);

    res.json({
      success: true,
      data: parsedData,
      fetchedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error fetching release notes:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'An error occurred while fetching release notes.'
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
