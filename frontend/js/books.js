import {API} from "./config.js";
import {authFetch} from "./auth.js";
import {showError, extractErrorMessage} from "./errors.js";
import {openEditModal, closeEditModal, closeAddModal} from "./modals.js";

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
const syncAddStatus = setUpStatusField('status', 'rating');
const syncEditStatus = setUpStatusField('edit-status', 'edit-rating');

// SHOW BOOKS FUNCS
const SORTERS = {
    'newest': (a, b) => b.id - a.id,
    'title-asc': (a, b) => a.title.localeCompare(b.title),
    'title-desc': (a, b) => b.title.localeCompare(a.title),
    'author-asc': (a, b) => a.author.localeCompare(b.author),
    'genre-asc': (a, b) => a.genre.localeCompare(b.genre),
    'rating-desc': (a, b) => b.rating - a.rating,
    'rating-asc': (a, b) => a.rating - b.rating,
}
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
            'No books match your search.';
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
document.getElementById('sort-select').addEventListener('change', updateList);

document.getElementById('status-tabs').addEventListener('click', function(event)
{
    const tab = event.target.closest('button[data-status]');
    if (!tab) return;

    currentStatus = tab.dataset.status;

    document.querySelectorAll('#status-tabs .tab').forEach(t =>
        t.classList.toggle('active', t === tab));

    updateList();
});

// ADD NEW BOOK
document.getElementById('add-book-form').addEventListener(
    'submit', async function(event)
    {
        event.preventDefault();

        const status = document.getElementById('status').value;
        const newBook =
            {
                title: document.getElementById('title').value,
                author: document.getElementById('author').value,
                genre: document.getElementById('genre').value,
                status: status,
                rating: parseInt(document.getElementById('rating').value)
            };

        const response = await authFetch(`${API}/books`,
            {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify(newBook)
            });

        if(!response.ok)
        {
            const error = await response.json();
            showError(extractErrorMessage(error));
            return;
        }

        document.getElementById('add-book-form').reset();

        loadBooks();
        closeAddModal();
    });

// UPDATE BOOK
document.getElementById('edit-book-form').addEventListener(
    'submit', async function(event)
    {
        event.preventDefault();

        const status = document.getElementById('edit-status').value;
        const updatedBook =
            {
                title: document.getElementById('edit-title').value,
                author: document.getElementById('edit-author').value,
                genre: document.getElementById('edit-genre').value,
                status: status,
                rating: parseInt(document.getElementById('edit-rating').value)
            };

        const response = await authFetch(`${API}/books/${editingId}`,
            {
                method: 'PUT',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify(updatedBook)
            }
        );

        if(!response.ok)
        {
            const error = await response.json();
            showError(extractErrorMessage(error));
            return;
        }

        document.getElementById('edit-book-form').reset();
        loadBooks();
        closeEditModal();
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

    editingId = id;
    document.getElementById('edit-title').value = book.title;
    document.getElementById('edit-author').value = book.author;
    document.getElementById('edit-genre').value = book.genre;
    document.getElementById('edit-status').value = book.status;
    document.getElementById('edit-rating').value = book.rating;
    syncEditStatus();
    openEditModal();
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