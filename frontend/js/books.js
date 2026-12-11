import {API} from "./config.js";
import {authFetch} from "./auth.js";
import {showError, extractErrorMessage} from "./errors.js";
import {openBookModal, closeBookModal} from "./modals.js";

let allBooks = [];
let editingId = null;
let currentStatus = 'all';

function checkForHtmlSyntax(text)
{
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// READING STATUS FUNCS
const STATUS_LABELS  = {
    want_to_read: "Want to read",
    reading: "Reading",
    finished: "Finished",
};
function setUpStatusField(statusId, ratingId)
{
    const status = document.getElementById(statusId);
    const rating = document.getElementById(ratingId);

    function sync(){
        const finished = status.value === 'finished';
        rating.classList.toggle('hidden', !finished);
        rating.required = finished;
        if(!finished) rating.value = '';
    }

    status.addEventListener('change', sync);
    status.form.addEventListener('reset', () => setTimeout(sync, 0));

    sync();
    return sync;
}
const syncBookStatus = setUpStatusField('book-status', 'book-rating');

// SORT
function thenBy(...comparers)
{
    return (a, b) => {
        for (const compare of comparers){
            const result = compare(a, b);
            if(result !== 0) return result;
        }
        return 0;;
    };
}
function byRating(direction)
{
    return (a, b) => {
        if(a.rating === null && b.rating === null) return 0;
        if(a.rating === null) return 1;
        if(b.rating === null) return -1;
        return direction * (a.rating - b.rating);
    };
}

const byNewest = (a, b) => b.id - a.id;
const byTitle  = (a, b) => a.title.localeCompare(b.title);
const byAuthor = (a, b) => a.author.localeCompare(b.author);
const byGenre  = (a, b) => a.genre.localeCompare(b.genre);

const SORTERS = {
    'newest': byNewest,
    'title-asc': thenBy(byTitle, byNewest),
    'title-desc': thenBy((a, b) => byTitle(b, a), byNewest),
    'author-asc': thenBy(byAuthor, byTitle),
    'genre-asc': thenBy(byGenre, byTitle),
    'rating-desc': thenBy(byRating(-1), byTitle),
    'rating-asc': thenBy(byRating(1), byTitle),
}

// SAVE CURRENT TABS
const PREFS_KEY = 'bookPrefs';
function loadPrefs(){
    try{
        return JSON.parse(localStorage.getItem(PREFS_KEY)) || {};
    }catch{
        return {};
    }
}
function savePrefs(){
    try{
        localStorage.setItem(PREFS_KEY, JSON.stringify({
            sort: document.getElementById('sort-select').value,
            status: currentStatus,
        }));
    } catch{
    }
}

function applySavedPrefs(){
    const prefs = loadPrefs();

    if(SORTERS[prefs.sort]){
        document.getElementById('sort-select').value = prefs.sort
    }

    if(['all', 'want_to_read', 'reading', 'finished'].includes(prefs.status)){
        currentStatus = prefs.status;
        document.querySelectorAll('#status-tabs .tab').forEach(tab =>
            tab.classList.toggle('active', tab.dataset.status === currentStatus));
    }
}
applySavedPrefs();

// SHOW BOOKS
function updateList()
{
    const query = document.getElementById('search-box').value.toLowerCase();
    const sortKey = document.getElementById('sort-select').value;

    const visible = allBooks.filter(book => currentStatus === 'all' || book.status === currentStatus)
        .filter(book => book.title.toLowerCase().includes(query))
        .sort(SORTERS[sortKey]);

    renderBooks(visible);
}
function renderBooks(books)
{
    const listDiv = document.getElementById('book-list');
    listDiv.innerHTML = '';

    if(books.length === 0){
        const message = allBooks.length === 0 ?
            'No books yet. Click "+Add book" to add your first one.' :
            'No books match your search ot filter.';
        listDiv.innerHTML = `<p class="empty-message">${message}</p>`;
        return;
    }

    books.forEach(book =>
    {
        listDiv.innerHTML +=
            `<div class="book-card">
				<div class="book-info">
					<strong>${checkForHtmlSyntax(book.title)}</strong>
					 <span class="author">by ${checkForHtmlSyntax(book.author)}</span>
					<br>
					<small>${checkForHtmlSyntax(book.genre)} ~ ${STATUS_LABELS[book.status]}
                        ${book.rating ? ' ~ rating: ' + book.rating : ''}</small>
				</div>

				<div class="book-actions">
					<button data-action="edit" data-id="${book.id}">Edit</button>
					<button data-action="delete" data-id="${book.id}">Delete</button>
				</div>
			</div>`;
    });
}
export async function loadBooks()
{
    const listDiv = document.getElementById('book-list');
    const showLoading = allBooks.length === 0;

    if(showLoading)
    {
        listDiv.innerHTML = '<p class=empty-message">Loading books...</p>';
    }

    const response = await authFetch(`${API}/books`);
    if(!response.ok) return;
    allBooks = await response.json();
    updateList();
}

// SEARCH FOR A BOOK
document.getElementById('search-box').addEventListener('input', updateList);

// SORT BOOKS
document.getElementById('sort-select').addEventListener('change', () => {
    savePrefs();
    updateList();
});

document.getElementById('status-tabs').addEventListener('click', function(event)
{
    const tab = event.target.closest('button[data-status]');
    if (!tab) return;

    currentStatus = tab.dataset.status;
    savePrefs();

    document.querySelectorAll('#status-tabs .tab').forEach(t =>
        t.classList.toggle('active', t === tab));

    updateList();
});

// ADD NEW BOOK
export function openAddBookModal()
{
    editingId = null;
    document.getElementById('book-form').reset();
    openBookModal('Add a Book', 'Add Book');
}

document.getElementById('book-form').addEventListener('submit', async function(event)
{
    event.preventDefault();

    const status = document.getElementById('book-status').value;

    const book = {
        title: document.getElementById('book-title').value,
        author: document.getElementById('book-author').value,
        genre: document.getElementById('book-genre').value,
        status: status,
        rating: status === 'finished' ?
        parseInt(document.getElementById('book-rating').value) : null,
    };

    const isEditing = editingId !== null;
    const url = isEditing ? `${API}/books/${editingId}` : `${API}/books`;
    const method = isEditing ? 'PUT' : 'POST';

    const response = await authFetch(url, {
        method: method,
        headers: {'Content-Type' : 'application/json'},
        body: JSON.stringify(book)
    });

    if(!response.ok){
        const error = await response.json();
        showError(extractErrorMessage(error));
        return;
    }

    closeBookModal();
    editingId = null;
    loadBooks();
});

// EDIT AND DELETE BUTTON LISTENER
document.getElementById('book-list').addEventListener('click',
    function(event)
    {
        const button = event.target.closest('button[data-action]');
        if(!button) return;

        const id = Number(button.dataset.id);

        if(button.dataset.action === 'edit') startEdit(id);
        if(button.dataset.action === 'delete') deleteBook(id);
    })

// SET UP EDIT MODAL
function startEdit(id)
{
    const book = allBooks.find(book => book.id === id);
    if(!book) return;

    editingId = id;
    document.getElementById('book-title').value = book.title;
    document.getElementById('book-author').value = book.author;
    document.getElementById('book-genre').value = book.genre;
    document.getElementById('book-status').value = book.status;
    document.getElementById('book-rating').value = book.rating;
    syncBookStatus();
    openBookModal('Edit Book', 'Save Changes');
}

// DELETE BOOK
export function clearBooks()
{
    allBooks = [];
    document.getElementById('book-list').innerHTML = '';
}
async function deleteBook(bookId)
{
    const confirmed = confirm('Are you sure you want to delete this book?');

    if(!confirmed) return;

    const response = await authFetch(`${API}/books/${bookId}`,
        {method: 'DELETE'});

    if(!response.ok)
    {
        const error = await response.json();
        showError(extractErrorMessage(error));
        return;
    }
    loadBooks();
}