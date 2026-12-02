const GOODREADS_USER_ID = '166643433';
const GOODREADS_PROFILE_URL = 'https://www.goodreads.com/user/show/166643433-norman';
const BOOKS_TO_SHOW = 8;
const BAR_WIDTH = 24;
// Goodreads retired its RSS shelf feeds. This embed script is what is left: the 20 most recent
// reads with title, author and rating. It sends no CORS headers, so it loads as a script tag.
const WIDGET_URL = `https://www.goodreads.com/review/custom_widget/${GOODREADS_USER_ID}.Books?shelf=read&show_author=1&show_rating=1&show_title=1`;
const WIDGET_TARGET_ID = 'gr_custom_widget_';

/** The widget script writes its markup into #gr_custom_widget_. A template keeps it inert (no cover or star image requests). */
function loadWidget() {
    return new Promise((resolve, reject) => {
        const target = document.createElement('template');
        target.id = WIDGET_TARGET_ID;
        const script = document.createElement('script');
        script.src = WIDGET_URL;
        script.onload = () => resolve(target.content);
        script.onerror = () => reject(new Error('Goodreads widget failed to load'));
        document.body.append(target, script);
    });
}

function parseBooks(widget) {
    return [...widget.querySelectorAll('.gr_custom_each_container_')].map(entry => {
        const link = entry.querySelector('.gr_custom_title_ a');
        // The title links to the review, which needs a sign-in. The cover filename carries the book id.
        const bookId = entry.querySelector('.gr_custom_book_container_ img')?.src.match(/\/(\d+)\.[^/]*$/)?.[1];
        return {
            title: link.textContent.trim(),
            author: entry.querySelector('.gr_custom_author_ a')?.textContent.trim() ?? '',
            url: bookId ? `https://www.goodreads.com/book/show/${bookId}` : link.href,
            rating: entry.querySelectorAll('.gr_custom_rating_ img[src*="star_active"]').length
        };
    });
}

/** One text bar chart: rows of `label  ####  value`, sized against the largest row. */
export function chartText(title, rows) {
    const max = Math.max(...rows.map(row => row.value), 1);
    const labelWidth = Math.max(...rows.map(row => row.label.length));
    const body = rows.map(row => {
        const filled = row.value ? Math.max(1, Math.round((row.value / max) * BAR_WIDTH)) : 0;
        const bar = '#'.repeat(filled).padEnd(BAR_WIDTH);
        return `${row.label.padEnd(labelWidth)}  ${bar}  ${row.value.toLocaleString()}`;
    }).join('\n');

    return `${title}\n\n${body}`;
}

function barChart(title, rows) {
    const chart = document.createElement('pre');
    chart.textContent = chartText(title, rows);
    return chart;
}

function bookListItem(book) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = book.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = book.title;
    item.append(link, ` by ${book.author}`);
    return item;
}

async function loadBooks() {
    const statsElement = document.getElementById('reading-stats');
    const chartsElement = document.getElementById('reading-charts');
    const list = document.getElementById('books');
    if (!statsElement || !chartsElement || !list) return;

    statsElement.textContent = 'Loading reading data\u2026';

    try {
        const books = parseBooks(await loadWidget());
        if (!books.length) throw new Error('Goodreads widget had no books');

        const rated = books.filter(book => book.rating > 0);
        statsElement.textContent = '';
        if (rated.length) {
            const average = (rated.reduce((total, book) => total + book.rating, 0) / rated.length).toFixed(1);
            statsElement.textContent = `avg. rating ${average}/5 over the last ${rated.length} rated reads`;
            chartsElement.replaceChildren(barChart(`Ratings given, last ${rated.length} rated reads`,
                [5, 4, 3, 2, 1].map(stars => ({
                    label: `${stars} star`,
                    value: rated.filter(book => book.rating === stars).length
                }))));
        }
        list.replaceChildren(...books.slice(0, BOOKS_TO_SHOW).map(bookListItem));
    } catch (error) {
        console.error('Failed to load books from Goodreads:', error);
        const link = document.createElement('a');
        link.href = GOODREADS_PROFILE_URL;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'see Goodreads';
        statsElement.replaceChildren('Could not load reading data right now \u2014 ', link, '.');
    }
}

if (typeof document !== 'undefined') loadBooks();
