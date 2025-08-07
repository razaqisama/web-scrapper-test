const express = require('express');
const puppeteer = require('puppeteer');
const axios = require('axios');

const app = express();
const PORT = 4000;

// Middleware to parse JSON
app.use(express.json());

/**
 * Main scraping function that handles the entire eBay scraping workflow
 * @param {string} keyword - Search keyword for eBay
 * @returns {Array} Array of product objects with name, price, and description
 */
async function scrapeEbayProducts(keyword) {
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
            
            // Safety limit to prevent infinite loops
            if (currentPage > 10) {
                console.log('Reached maximum page limit (10 pages)');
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
                
                // Call the local AI Extractor API
                const extractorResponse = await axios.post('http://localhost:1136/extract', {
                    html: bodyHTML,
                    url: productUrl
                }, {
                    timeout: 10000,
                    headers: {
                        'Content-Type': 'application/json'
                    }
                });
                
                let productData = extractorResponse.data;
                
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
        const { keyword } = req.query;
        
        if (!keyword) {
            return res.status(400).json({
                error: 'Missing required parameter: keyword',
                usage: 'GET /scrape?keyword=your_search_term'
            });
        }
        
        console.log(`Starting scraping process for keyword: ${keyword}`);
        const startTime = Date.now();
        
        const results = await scrapeEbayProducts(keyword);
        
        const endTime = Date.now();
        const duration = (endTime - startTime) / 1000;
        
        console.log(`Scraping completed in ${duration} seconds. Found ${results.length} products.`);
        
        // Return results in JSON format as required
        res.json({
            keyword: keyword,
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
            scrape: 'GET /scrape?keyword=your_search_term',
            health: 'GET /health'
        },
        requirements: 'This API requires the AI Extractor service to be running at http://localhost:1136',
        example: 'curl "http://localhost:4000/scrape?keyword=nike"'
    });
});

// Start the server
app.listen(PORT, () => {
    console.log(`eBay Scraper API is running on http://localhost:${PORT}`);
    console.log(`Make sure the AI Extractor service is running on http://localhost:1136`);
    console.log(`Usage: GET /scrape?keyword=your_search_term`);
});

module.exports = app;