import {showError} from "./errors.js";
import {closeBookModal} from "./modals.js";
import {loadGenres, setupGenrePicker} from "./genres.js";
import{get_token, authenticate, setSessionExpiredHandler} from "./auth.js";
import {clearBooks, loadBooks, openAddBookModal} from "./books.js";

// AUTHENTICATION FUNCTIONS
function showAuth()
{
	document.getElementById('auth-section').classList.remove('hidden');
	document.getElementById('app-section').classList.add('hidden');
}
function showApp()
{
	document.getElementById('app-section').classList.remove('hidden');
	document.getElementById('auth-section').classList.add('hidden');

	loadBooks();
}

function logout()
{
	localStorage.removeItem('token');
	clearBooks();
	showAuth();
}
async function doLogin()
{
	const data = await authenticate("/login");
	if(!data) return;

	localStorage.setItem('token', data.access_token);
	document.getElementById('auth-form').reset();
	showApp();
}

// LOG IN AND REGISTER BUTTONS ACTIVATION
document.getElementById('auth-form').addEventListener(
	'submit', function(event)
{
	event.preventDefault();
	doLogin();
});
document.getElementById('register-button').addEventListener(
	'click', async function(){
		const created = await authenticate("/register");
		if (created) doLogin();
	});

loadGenres();
setupGenrePicker('book-genre', 'book-genre-options');

document.getElementById('add-book-button').addEventListener('click', openAddBookModal);
document.getElementById('logout-button').addEventListener('click', logout);

document.getElementById('book-cancel').addEventListener('click', closeBookModal);
document.addEventListener('keydown', function(event) {
	if (event.key === 'Escape') closeBookModal();
});
document.getElementById('book-modal-overlay').addEventListener('click', function(event) {
	if (event.target === this) closeBookModal();
});

setSessionExpiredHandler(() =>{
	logout();
	showError('Session expired. Please log in again.');
})

if (get_token()) { showApp(); } else { showAuth(); }