# Task: Create an eBay Scraper API with Local AI Integration

## Project Summary

[cite_start]You are tasked with creating an API using Javascript [cite: 11] [cite_start]that functions as a scraper for the eBay website[cite: 7]. [cite_start]The main objective is to extract a list of products based on a keyword, handle all pages (pagination) [cite: 16][cite_start], and for each product, scrape the name, price, and description from its detail page[cite: 14, 15]. The data extraction process from the HTML will be done by calling a separate, local API (the AI Extractor) running at `http://localhost:1136`. [cite_start]The final result must be returned in JSON format[cite: 13].

---

## Mandatory Criteria

- [cite_start]**Programming Language**: Javascript [cite: 11]
- [cite_start]**API Output**: Must be in JSON format [cite: 13]
- [cite_start]**Data to be Extracted**: At a minimum, `product_name`, `product_price`, and `product_description` [cite: 14]
- [cite_start]**Description Source**: Must be retrieved from each product's detail page [cite: 15]
- [cite_start]**Scraping Scope**: All products across all search result pages (pagination) [cite: 16]
- [cite_start]**Handling Null/Empty Values**: If a field does not have a value, return `'-'` [cite: 17]
- [cite_start]**Submission**: The complete code must be uploaded to a public GitHub repository with a clear `README.md` file [cite: 19, 21]

---

## Execution Plan (To-Do List)

### Phase 1: Project Setup and Dependencies
- [ ] **1.1.** Initialize a new Node.js project with `npm init`.
- [ ] **1.2.** Install all required dependencies:
    - `express`: To build the main API server.
    - `puppeteer` or `playwright`: For browser automation and opening eBay pages.
    - `axios` or `node-fetch`: To make HTTP requests to the local AI Extractor API (`http://localhost:1136`).

### Phase 2: Scraping and Navigation Logic
- [ ] **2.1.** Create a function to open the eBay search results page (e.g., `https://www.ebay.com/sch/i.html?_nkw=nike`). This function should be able to accept a keyword dynamically.
- [ ] **2.2.** Implement logic to extract all individual URLs that lead to the product detail pages from the current search results page.
- [ ] **2.3.** Build the pagination mechanism. Create a loop that will:
    - Scrape the current page.
    - Change the URL parameter (`_pgn=1` to `_pgn=2`, etc.) or find and click the "Next" button.
    - Stop the loop when there are no more pages.
    - Collect all product URLs from all pages into a single array.

### Phase 3: Integration with the Local AI Extractor API
- [ ] **3.1.** Create a function that will iterate over each product URL collected in Phase 2.
- [ ] **3.2.** Inside the loop, for each product URL:
    - [ ] **3.2.1.** Use Puppeteer/Playwright to visit the product detail page URL.
    - [ ] **3.2.2.** Once the page is fully loaded, extract its entire `<body>` HTML content.
    - [ ] **3.2.3.** Make a `POST` request to the AI Extractor API at `http://localhost:1136/extract`. Send the extracted HTML in the request body.
    - [ ] **3.2.4.** Capture the JSON response returned by the AI Extractor. This response is assumed to contain `{ "product_name": "...", "product_price": "...", "product_description": "..." }`.
    - [ ] **3.2.5.** Perform validation on the received JSON. Check each field. [cite_start]If its value is empty, `null`, or non-existent, replace its value with `'-'` as required[cite: 17].
    - [ ] **3.2.6.** Save this cleaned JSON object to a final results array.

### Phase 4: Main API Server Development
- [ ] **4.1.** Use Express.js to create a web server running on a port you specify (e.g., 4000).
- [ ] **4.2.** Create an API endpoint, e.g., `GET /scrape`. This endpoint must accept a query parameter, such as `/scrape?keyword=nike`.
- [ ] **4.3.** Connect the logic. A call to this endpoint should trigger the entire workflow defined in Phase 2 and 3.
- [ ] [cite_start]**4.4.** After all scraping and extraction processes are complete, the endpoint must return the final results array (from step 3.2.6) as a JSON response[cite: 13].

### Phase 5: Finalization and Documentation
- [ ] [cite_start]**5.1.** Create a comprehensive `README.md` file[cite: 21]. It must include:
    - A brief description of what the API does.
    - Dependency installation instructions (`npm install`).
    - Instructions for running the server (`npm start` or `node index.js`).
    - **Important**: Mention that this project requires the local AI Extractor service to be running at `http://localhost:1136` to function correctly.
    - An example of how to use the API (`curl "http://localhost:4000/scrape?keyword=nike"`).
- [ ] **5.2.** Initialize Git, commit all project files.
- [ ] [cite_start]**5.3.** Create a new repository on GitHub and set it to public[cite: 19].
- [ ] **5.4.** Push all your code to that GitHub repository.
- [ ] [cite_start]**5.5.** Prepare the repository link for submission[cite: 20].