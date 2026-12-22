# PulseBudget — Income & Expense Tracker

A responsive, accessible, browser-based Income & Expense Tracker built strictly with **semantic HTML5**, **CSS3**, and **vanilla ES6+ JavaScript** (no frameworks or external libraries).

## Live Demo

- **Live Link (GitHub Pages):** https://vidushisaini21.github.io/Milestone-Project-1/
- **Repository:** https://github.com/vidushisaini21/Milestone-Project-1

## Features

### Core Features
- **Add Transactions:** Record income or expenses with description, amount, type, category, and date.
- **Instant Summary Cards:** Automatically calculates and updates **Current Balance**, **Total Income**, and **Total Expenses**.
- **Color-Coded Transaction List:** Clearly distinguishes income (green) and expenses (red) with category badges and formatted dates.
- **Edit & Delete:** Modify any existing transaction or delete entries with instant recalculation.
- **Filter & Search:** Filter transactions by type (All / Income / Expense), category, or description search.
- **Form Validation:** Prevents empty fields, non-positive amounts, and missing dates with accessible inline error messages.
- **Empty State:** Friendly guidance when no transactions exist or when filters return no matches.
- **Local Persistence:** Automatically saves transactions, theme preference, and currency selection in `localStorage`.

### Stretch Features
- **Dark / Light Mode Toggle:** Smooth theme switching using CSS custom properties, persisted in `localStorage`.
- **Category-wise Expense Breakdown:** Pure CSS/JS progress bar chart showing spending distribution and percentages by category.
- **CSV Export:** Download all recorded transactions as a `.csv` file.
- **Live Currency Conversion:** Uses `fetch` and `async/await` with the free [ExchangeRate-API](https://open.er-api.com/v6/latest/INR) to display the current balance in a selectable secondary currency (USD, EUR, GBP, JPY, AUD), with graceful offline fallback.

## Tech Stack

- **HTML5:** Semantic landmarks (`<header>`, `<main>`, `<section>`, `<form>`, `<footer>`), accessible `<label>` elements, and ARIA attributes.
- **CSS3:** Flexbox, CSS Grid, CSS custom properties (variables), responsive media queries for mobile, tablet, and desktop, and `:focus-visible` states.
- **JavaScript (ES6+):** Arrow functions, `const`/`let`, template literals, destructuring, spread operator, array methods (`map`, `filter`, `reduce`, `find`), and `async/await`.

## Project Structure

```text
├── index.html   # Semantic HTML5 structure and accessible form
├── style.css    # Responsive layout, theme variables, and component styles
├── script.js    # ES6+ state management, validation, DOM updates, API & CSV logic
├── .gitignore   # Ignored system/editor files
└── README.md    # Project documentation
```

## Getting Started

1. Clone or download this repository.
2. Open `index.html` directly in any modern web browser (or serve with VS Code Live Server).
3. Start adding your income and expense entries!

## Screenshots

> _Add screenshots of the desktop (light & dark mode) and mobile views here before submitting._
> - `screenshots/desktop-light.png`
> - `screenshots/desktop-dark.png`
> - `screenshots/mobile-view.png`

## AI Usage Disclosure

AI assistance was used during development for:
- Structuring the semantic HTML5 layout and ARIA accessibility attributes.
- Designing the CSS custom properties for light/dark themes and responsive Flexbox/Grid breakpoints.
- Drafting and reviewing the ES6+ JavaScript modules (validation, `localStorage` persistence, CSV escaping, and `async/await` currency conversion).
