/**
 * Simple test script to verify the eBay Scraper API functionality
 * This script tests the API endpoints without actually running the scraper
 */

const axios = require('axios');

const API_BASE = 'http://localhost:4000';

async function testAPI() {
    console.log('🧪 Testing eBay Scraper API...\n');
    
    try {
        // Test 1: Health check
        console.log('1️⃣ Testing health endpoint...');
        const healthResponse = await axios.get(`${API_BASE}/health`);
        console.log('✅ Health check passed:', healthResponse.data.status);
        
        // Test 2: Root endpoint
        console.log('\n2️⃣ Testing root endpoint...');
        const rootResponse = await axios.get(`${API_BASE}/`);
        console.log('✅ Root endpoint working:', rootResponse.data.message);
        
        // Test 3: Scrape endpoint validation (without keyword)
        console.log('\n3️⃣ Testing scrape endpoint validation...');
        try {
            await axios.get(`${API_BASE}/scrape`);
        } catch (error) {
            if (error.response && error.response.status === 400) {
                console.log('✅ Parameter validation working: Missing keyword properly rejected');
            } else {
                throw error;
            }
        }
        
        console.log('\n🎉 All basic API tests passed!');
        console.log('\n📝 To test full scraping functionality:');
        console.log('1. Make sure the AI Extractor service is running at http://localhost:1136');
        console.log('2. Run: curl "http://localhost:4000/scrape?keyword=test"');
        
    } catch (error) {
        console.error('❌ API test failed:', error.message);
        if (error.code === 'ECONNREFUSED') {
            console.log('\n💡 Make sure the API server is running:');
            console.log('   npm start');
        }
    }
}

// Run the test if this file is executed directly
if (require.main === module) {
    testAPI();
}

module.exports = testAPI;