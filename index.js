const express = require('express');
const puppeteer = require('puppeteer');
const dotenv = require('dotenv');

dotenv.config();
// const axios = require('axios');

const app = express();
const PORT = 4000;

// Middleware to parse JSON
app.use(express.json());

/**
 * Product extractor using Gemini via @google/genai with fallback to regex parsing.
 * The Gemini API key is read from env: GOOGLE_API_KEY, GEMINI_API_KEY, or GOOGLE_GENERATIVE_AI_API_KEY.
 * @param {string} html - HTML content from product page
 * @param {string} url - Product URL for context
 * @returns {Promise<Object>} Extracted product data
 */
async function mockAIExtractor(html, url) { // keeping the same name for compatibility
    // If no API key is present, use the local regex fallback immediately
    const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;

    // Helper: lightweight regex fallback
    const regexFallback = () => {
        try {
            const productData = { product_name: '-', product_price: '-', product_description: '-' };
            const nameMatches = html.match(/<h1[^>]*id="x-title-label-lbl"[^>]*>([^<]+)</i) ||
                               html.match(/<h1[^>]*class="[^"]*notranslate[^"]*"[^>]*>([^<]+)</i) ||
                               html.match(/<title>([^|]+)/i);
            if (nameMatches && nameMatches[1]) {
                productData.product_name = nameMatches[1].trim();
            }
            const priceMatches = html.match(/class="[^"]*price[^"]*"[^>]*>[\s\S]*?\$([0-9,]+\.?[0-9]*)/i) ||
                                html.match(/\$([0-9,]+\.?[0-9]*)/i) ||
                                html.match(/USD\s*([0-9,]+\.?[0-9]*)/i);
            if (priceMatches && priceMatches[1]) {
                productData.product_price = `$${priceMatches[1]}`;
            }
            const descMatches = html.match(/<div[^>]*class="[^"]*description[^"]*"[^>]*>([^<]+)/i) ||
                               html.match(/<meta[^>]*name="description"[^>]*content="([^"]+)"/i) ||
                               html.match(/<p[^>]*>([^<]{50,200})</i);
            if (descMatches && descMatches[1]) {
                const text = descMatches[1].trim();
                productData.product_description = (text.length > 200 ? text.substring(0, 200) + '...' : text);
            }
            console.log(`Regex fallback extracted: ${productData.product_name} - ${productData.product_price}`);
            return productData;
        } catch (e) {
            return { product_name: '-', product_price: '-', product_description: '-' };
        }
    };

    if (!apiKey) {
        console.warn('Gemini API key not found. Using regex fallback extractor.');
        return regexFallback();
    }

    try {
        // Dynamically import ESM-only SDK in CommonJS context
        const { GoogleGenAI } = await import('@google/genai');
        const ai = new GoogleGenAI({ apiKey });

        // Trim HTML to a reasonable size to avoid excessive token usage
        const MAX_HTML_CHARS = 120_000; // ~120k chars
        const htmlSnippet = html.length > MAX_HTML_CHARS ? html.substring(0, MAX_HTML_CHARS) : html;

        const systemInstruction = [
            'You are an information extraction engine.',
            'Given raw HTML of an e-commerce product page, extract a JSON object with EXACTLY these keys:',
            '{\n  "product_name": string,\n  "product_price": string,\n  "product_description": string\n}',
            'Rules:',
            "- If a value is missing or uncertain, use '-' (single hyphen) as the value.",
            '- Prefer the main product detail description over boilerplate.',
            '- Do not include any other fields. Only those three keys.'
        ].join('\n');

        const userContent = `URL: ${url}\n\nHTML:\n\n${htmlSnippet}`;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: [
                { role: 'user', parts: [{ text: systemInstruction }] },
                { role: 'user', parts: [{ text: userContent }] }
            ],
            // Keep thinking budget at 0 for speed/cost; enforce structured JSON output
            config: {
                thinkingConfig: { thinkingBudget: 0 },
                responseMimeType: 'application/json',
                responseSchema: {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                        product_name: { type: 'string' },
                        product_price: { type: 'string' },
                        product_description: { type: 'string' }
                    },
                    required: ['product_name', 'product_price', 'product_description']
                }
            }
        });

        let text = response?.text || '';
        // Some models may return fenced code blocks. Extract JSON content safely.
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            text = jsonMatch[0];
        }

        let parsed;
        try {
            parsed = JSON.parse(text);
        } catch (_) {
            console.warn('Gemini returned non-JSON text. Falling back to regex.', { preview: text?.slice(0, 120) });
            return regexFallback();
        }

        const cleaned = {
            product_name: parsed.product_name,
            product_price: parsed.product_price,
            product_description: parsed.product_description
        };

        // Normalize empties to '-'
        Object.keys(cleaned).forEach(k => {
            if (!cleaned[k] || cleaned[k] === '' || cleaned[k] === null || cleaned[k] === undefined) {
                cleaned[k] = '-';
            }
        });

        console.log(`Gemini extracted: ${cleaned.product_name} - ${cleaned.product_price}`);
        return cleaned;
    } catch (error) {
        console.error('Gemini extractor error. Falling back to regex.', error?.message || error);
        return regexFallback();
    }
}

/**
 * Main scraping function that handles the entire eBay scraping workflow
 * @param {string} keyword - Search keyword for eBay
 * @param {number} maxPages - Maximum number of pages to scrape (default: 10)
 * @returns {Array} Array of product objects with name, price, and description
 */
async function scrapeEbayProducts(keyword, maxPages = 10) {
    const browser = await puppeteer.launch({ 
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    try {
        const page = await browser.newPage();
        
        // Set user agent to avoid detection
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
        
        let allProductUrls = [];
        let currentPage = 1;
        let hasNextPage = true;
        
        console.log(`Starting to scrape eBay for keyword: ${keyword}`);
        
        // Phase 2: Scraping and Navigation Logic
        while (hasNextPage) {
            const searchUrl = `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(keyword)}&_pgn=${currentPage}`;
            console.log(`Scraping page ${currentPage}: ${searchUrl}`);
            
            await page.goto(searchUrl, { waitUntil: 'networkidle2' });
            
            // Extract product URLs from current page
            const productUrls = await page.evaluate(() => {
                const links = [];
                // Select product links from search results
                const productElements = document.querySelectorAll('.s-item__link, .s-item__title a, [data-viewport] a[href*="/itm/"]');
                
                productElements.forEach(element => {
                    const href = element.href;
                    if (href && href.includes('/itm/') && !href.includes('pulsar')) {
                        links.push(href.split('?')[0]); // Remove query parameters
                    }
                });
                
                return [...new Set(links)]; // Remove duplicates
            });
            
            console.log(`Found ${productUrls.length} products on page ${currentPage}`);
            allProductUrls = allProductUrls.concat(productUrls);
            
            // Check if there's a next page
            hasNextPage = await page.evaluate(() => {
                const nextButton = document.querySelector('.pagination__next:not([aria-disabled="true"])');
                return nextButton !== null;
            });
            
            currentPage++;
            
            // Check if we've reached the maximum page limit
            if (currentPage > maxPages) {
                console.log(`Reached maximum page limit (${maxPages} pages)`);
                break;
            }
            
            // Add delay between page requests
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
        
        console.log(`Total products found across all pages: ${allProductUrls.length}`);
        
        // Phase 3: Integration with Local AI Extractor API
        const results = [];
        
        for (let i = 0; i < allProductUrls.length; i++) {
            const productUrl = allProductUrls[i];
            console.log(`Processing product ${i + 1}/${allProductUrls.length}: ${productUrl}`);
            
            try {
                // Visit product detail page
                await page.goto(productUrl, { waitUntil: 'networkidle2', timeout: 30000 });
                
                // Extract the entire body HTML
                const bodyHTML = await page.evaluate(() => {
                    return document.body.innerHTML;
                });
                
                // Use Gemini-backed extractor (with regex fallback inside)
                console.log(`Extracting with Gemini (fallback enabled) for: ${productUrl}`);
                let productData = await mockAIExtractor(bodyHTML, productUrl);
                
                // Validate and clean the response data
                const cleanedData = {
                    product_name: productData.product_name || productData.name || productData.title || '-',
                    product_price: productData.product_price || productData.price || productData.cost || '-',
                    product_description: productData.product_description || productData.description || '-'
                };
                
                // Replace empty, null, or undefined values with '-'
                Object.keys(cleanedData).forEach(key => {
                    if (!cleanedData[key] || cleanedData[key] === '' || cleanedData[key] === null || cleanedData[key] === undefined) {
                        cleanedData[key] = '-';
                    }
                });
                
                results.push(cleanedData);
                console.log(`Successfully processed product: ${cleanedData.product_name}`);
                
                // Add delay between requests to be respectful
                await new Promise(resolve => setTimeout(resolve, 500));
                
            } catch (error) {
                console.error(`Error processing product ${productUrl}:`, error.message);
                
                // Add a placeholder entry for failed extractions
                results.push({
                    product_name: '-',
                    product_price: '-',
                    product_description: '-',
                    error: `Failed to process: ${error.message}`,
                    url: productUrl
                });
            }
        }
        
        return results;
        
    } catch (error) {
        console.error('Error in scraping process:', error);
        throw error;
    } finally {
        await browser.close();
    }
}

// Phase 4: Main API Server Development
app.get('/scrape', async (req, res) => {
    try {
        const { keyword, max_pages } = req.query;
        
        if (!keyword) {
            return res.status(400).json({
                error: 'Missing required parameter: keyword',
                usage: 'GET /scrape?keyword=your_search_term&max_pages=5'
            });
        }
        
        // Parse and validate max_pages parameter
        let maxPages = 10; // default value
        if (max_pages) {
            const parsedMaxPages = parseInt(max_pages, 10);
            if (isNaN(parsedMaxPages) || parsedMaxPages < 1) {
                return res.status(400).json({
                    error: 'Invalid max_pages parameter: must be a positive integer',
                    usage: 'GET /scrape?keyword=your_search_term&max_pages=5'
                });
            }
            if (parsedMaxPages > 50) {
                return res.status(400).json({
                    error: 'max_pages parameter too large: maximum allowed is 50',
                    usage: 'GET /scrape?keyword=your_search_term&max_pages=5'
                });
            }
            maxPages = parsedMaxPages;
        }
        
        console.log(`Starting scraping process for keyword: ${keyword}, max pages: ${maxPages}`);
        const startTime = Date.now();
        
        const results = await scrapeEbayProducts(keyword, maxPages);
        
        const endTime = Date.now();
        const duration = (endTime - startTime) / 1000;
        
        console.log(`Scraping completed in ${duration} seconds. Found ${results.length} products.`);
        
        // Return results in JSON format as required
        res.json({
            keyword: keyword,
            max_pages_scraped: maxPages,
            total_products: results.length,
            scraping_duration_seconds: duration,
            timestamp: new Date().toISOString(),
            products: results
        });
        
    } catch (error) {
        console.error('API Error:', error);
        res.status(500).json({
            error: 'Internal server error during scraping',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        message: 'eBay Scraper API is running',
        timestamp: new Date().toISOString()
    });
});

// Root endpoint with usage information
app.get('/', (req, res) => {
    res.json({
        message: 'eBay Scraper API',
        usage: {
            scrape: 'GET /scrape?keyword=your_search_term&max_pages=5',
            health: 'GET /health'
        },
        parameters: {
            keyword: 'Required - Search term for eBay products',
            max_pages: 'Optional - Maximum pages to scrape (default: 10, max: 50)'
        },
        features: 'Self-contained API with built-in mock AI extractor - no external dependencies required',
        examples: [
            'curl "http://localhost:4000/scrape?keyword=nike"',
            'curl "http://localhost:4000/scrape?keyword=iphone&max_pages=3"'
        ]
    });
});

// Start the server
app.listen(PORT, () => {
    console.log(`eBay Scraper API is running on http://localhost:${PORT}`);
    console.log(`Using built-in mock AI extractor - no external service required`);
    console.log(`Usage: GET /scrape?keyword=your_search_term&max_pages=5`);
});

module.exports = app;