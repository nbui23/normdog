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

/** A text dot plot: one `o` per value, stacked over a number line in `step`s from `min` to `max`. */
export function dotPlotText(title, values, { min = 1, max = 5, step = 0.25 } = {}) {
    const counts = Array(Math.round((max - min) / step) + 1).fill(0);
    for (const value of values) counts[Math.round((value - min) / step)]++;
    const column = value => Math.round((value - min) / step) * 2;
    const rows = [];
    for (let level = Math.max(...counts); level >= 1; level--) {
        rows.push(counts.map(count => (count >= level ? 'o' : ' ')).join(' ').trimEnd());
    }
    const labels = Array(counts.length * 2 - 1).fill(' ');
    for (let tick = min; tick <= max; tick++) labels[column(tick)] = String(tick);
    const mean = values.reduce((total, value) => total + value, 0) / values.length;
    return [
        title, '', ...rows,
        '-'.repeat(counts.length * 2 - 1),
        labels.join('').trimEnd(),
        `${' '.repeat(column(mean))}^ avg ${mean.toFixed(1)}`
    ].join('\n');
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
    if (!statsElement || !list) return;

    statsElement.textContent = 'Loading reading data\u2026';

    try {
        const books = parseBooks(await loadWidget());
        if (!books.length) throw new Error('Goodreads widget had no books');

        const rated = books.filter(book => book.rating > 0);
        statsElement.textContent = '';
        if (rated.length) {
            const average = (rated.reduce((total, book) => total + book.rating, 0) / rated.length).toFixed(1);
            statsElement.textContent = `avg. rating ${average}/5 over the last ${rated.length} rated reads`;
            chartsElement?.replaceChildren(barChart(`Ratings given, last ${rated.length} rated reads`,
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

function tally(values) {
    const counts = new Map();
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
    return [...counts].map(([label, value]) => ({ label: String(label), value }));
}

function fillChart(id, title, rows) {
    const element = document.getElementById(id);
    if (element) element.textContent = chartText(title, rows);
}

function fillList(id, lines) {
    document.getElementById(id)?.replaceChildren(...lines.map(line => {
        const item = document.createElement('li');
        item.textContent = line;
        return item;
    }));
}

/** The reading log's history pages, from data/books.json (made by scripts/import_goodreads.py). */
async function loadStats() {
    const summary = document.getElementById('stats-summary');
    if (!summary) return;
    try {
        const books = await (await fetch('data/books.json')).json();
        const read = books.filter(book => book.shelf === 'read');
        const year = Math.max(...read.map(book => Number(book.read?.slice(0, 4)) || 0));
        const thisYear = read.filter(book => book.read?.startsWith(String(year)));
        const byLength = read.filter(book => book.pages).sort((a, b) => b.pages - a.pages);
        const pages = byLength.reduce((total, book) => total + book.pages, 0);
        const rated = read.filter(book => book.rating > 0);
        const average = rated.reduce((total, book) => total + book.rating, 0) / rated.length;
        const shelf = name => books.filter(book => book.shelf === name);

        fillList('stats-summary', [
            `${thisYear.length} books finished in ${year}, ${read.length} all time`,
            `${pages.toLocaleString()} pages read`,
            `avg. rating ${average.toFixed(1)}/5`,
            `longest: ${byLength[0].title} (${byLength[0].pages} pages)`,
            `shortest: ${byLength.at(-1).title} (${byLength.at(-1).pages} pages)`,
            `${shelf('currently-reading').length} on the go, ${shelf('to-read').length} in the to-read pile`
        ]);

        const lastMonth = Math.max(...thisYear.map(book => Number(book.read.slice(5, 7))));
        fillChart('chart-months', `books finished per month, ${year}`,
            Array.from({ length: lastMonth }, (_, i) => ({
                label: new Date(year, i).toLocaleString('en', { month: 'short' }).toLowerCase(),
                value: thisYear.filter(book => Number(book.read.slice(5, 7)) === i + 1).length
            })));
        const ratingsChart = document.getElementById('chart-ratings');
        if (ratingsChart) {
            ratingsChart.textContent = dotPlotText(`stars given, one o per book (${rated.length})`, rated.map(book => book.rating));
        }
        fillChart('chart-decades', 'when the books came out',
            tally(read.filter(book => book.year).map(book => `${Math.floor(book.year / 10) * 10}s`))
                .sort((a, b) => a.label.localeCompare(b.label)));
        fillChart('chart-authors', 'most-read authors',
            tally(read.map(book => book.author)).sort((a, b) => b.value - a.value).slice(0, 6));
        fillList('currently-reading', shelf('currently-reading').map(book => `${book.title} by ${book.author}`));
    } catch (error) {
        console.error('Failed to load data/books.json:', error);
        summary.textContent = 'Could not load reading data right now.';
    }
}

if (typeof document !== 'undefined') {
    loadBooks();
    loadStats();
}
