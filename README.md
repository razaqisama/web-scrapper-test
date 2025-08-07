# eBay Scraper API with Local AI Integration

A powerful Node.js API that scrapes eBay search results and extracts detailed product information using a local AI service for intelligent data extraction.

## 📋 Overview

This API allows you to search eBay for products by keyword and automatically extract detailed product information including:
- Product name
- Product price  
- Product description

The scraper handles pagination automatically, visiting all search result pages to collect comprehensive product data. For each product found, it visits the individual product detail page and uses a local AI Extractor service to intelligently parse the HTML and extract the required information.

## 🚀 Features

- **Comprehensive Search**: Scrapes all pages of eBay search results (handles pagination automatically)
- **Detailed Extraction**: Visits each product's detail page for accurate information
- **AI-Powered Parsing**: Uses local AI service for intelligent HTML data extraction
- **JSON Output**: Returns structured JSON data for easy integration
- **Error Handling**: Robust error handling with fallback values
- **Rate Limiting**: Built-in delays to respect eBay's servers
- **Clean Data**: Automatically handles null/empty values by replacing with '-'

## 🛠️ Prerequisites

**Important**: This project requires a local AI Extractor service to be running at `http://localhost:1136` to function correctly.

The AI Extractor service should accept POST requests to `/extract` endpoint with the following format:
```json
{
  "html": "<html content>",
  "url": "product_url"
}
```

And return a response containing:
```json
{
  "product_name": "Product Name",
  "product_price": "$99.99", 
  "product_description": "Product description..."
}
```

## 📦 Installation

1. Clone this repository:
```bash
git clone <repository-url>
cd web-scrapper
```

2. Install dependencies:
```bash
npm install
```

3. Make sure the AI Extractor service is running on `http://localhost:1136`

## 🚀 Running the Server

Start the API server:
```bash
npm start
```

Or for development with auto-restart:
```bash
npm run dev
```

The server will start on `http://localhost:4000`

## 📖 API Usage

### Scrape Products

**Endpoint**: `GET /scrape`

**Parameters**:
- `keyword` (required): Search term for eBay products

**Example**:
```bash
curl "http://localhost:4000/scrape?keyword=nike"
```

**Response**:
```json
{
  "keyword": "nike",
  "total_products": 25,
  "scraping_duration_seconds": 45.2,
  "timestamp": "2024-01-15T10:30:00.000Z",
  "products": [
    {
      "product_name": "Nike Air Max 270",
      "product_price": "$129.99",
      "product_description": "Nike Air Max 270 men's shoe delivers visible Air cushioning..."
    },
    {
      "product_name": "Nike Dri-FIT T-Shirt",
      "product_price": "$24.99", 
      "product_description": "Nike Dri-FIT technology helps you stay dry and comfortable..."
    }
  ]
}
```

### Health Check

**Endpoint**: `GET /health`

**Example**:
```bash
curl "http://localhost:4000/health"
```

### API Information

**Endpoint**: `GET /`

Returns API usage information and examples.

## 🔧 Configuration

The following settings can be modified in `index.js`:

- **PORT**: Server port (default: 4000)
- **AI_EXTRACTOR_URL**: Local AI service URL (default: http://localhost:1136)
- **MAX_PAGES**: Maximum pages to scrape per search (default: 10)
- **REQUEST_DELAY**: Delay between requests in milliseconds (default: 500-1000ms)

## 📊 Data Fields

For each product, the API extracts:

| Field | Description | Fallback Value |
|-------|-------------|----------------|
| `product_name` | Product title/name | '-' |
| `product_price` | Product price | '-' |
| `product_description` | Detailed product description from detail page | '-' |

**Note**: If any field is empty, null, or unavailable, it will be replaced with '-' as specified in the requirements.

## 🛡️ Error Handling

The API includes comprehensive error handling:

- **Missing Parameters**: Returns 400 error with usage information
- **AI Service Unavailable**: Continues scraping with placeholder data
- **Network Issues**: Retries and logs errors, continues with next products
- **Invalid Product Pages**: Skips problematic products and continues
- **Timeout Handling**: 30-second timeout for page loads, 10-second timeout for AI requests

## 🎯 Technical Implementation

### Architecture
- **Express.js**: RESTful API server
- **Puppeteer**: Headless browser automation for web scraping
- **Axios**: HTTP client for AI Extractor API communication

### Workflow
1. Accept keyword via API endpoint
2. Navigate to eBay search results
3. Extract all product URLs from all pages (pagination)
4. For each product URL:
   - Visit product detail page
   - Extract full HTML content
   - Send HTML to AI Extractor API
   - Process and validate response
   - Add to results array
5. Return comprehensive JSON response

### Performance Considerations
- Concurrent page processing (limited to prevent blocking)
- Respectful rate limiting with delays
- Efficient memory usage with streaming
- Timeout protection for reliability

## 🚨 Important Notes

1. **AI Extractor Dependency**: Ensure the local AI Extractor service is running at `http://localhost:1136` before starting the scraper
2. **Rate Limiting**: The scraper includes delays to be respectful to eBay's servers
3. **Legal Compliance**: Ensure your use complies with eBay's Terms of Service and robots.txt
4. **Resource Usage**: Large searches may take significant time and resources

## 📝 Development

### Project Structure
```
web-scrapper/
├── index.js          # Main application file
├── package.json      # Node.js dependencies and scripts  
├── README.md         # This documentation
└── node_modules/     # Installed dependencies
```

### Dependencies
- `express`: Web server framework
- `puppeteer`: Browser automation
- `axios`: HTTP requests to AI service

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

ISC License - see package.json for details

## ⚠️ Disclaimer

This tool is for educational and research purposes. Users are responsible for ensuring their usage complies with eBay's Terms of Service and applicable laws. The developers are not responsible for any misuse of this software.

---

Made with ❤️ for efficient eBay data extraction