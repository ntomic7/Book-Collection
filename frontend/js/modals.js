export function openBookModal(heading, submitLabel)
{
    document.getElementById('book-modal-title').textContent = heading;
    document.getElementById('book-submit').textContent = submitLabel;
    document.getElementById('book-modal-overlay').classList.add('active');
}

export function closeBookModal()
{
    document.getElementById('book-modal-overlay').classList.remove('active');
    document.getElementById('book-form').reset();
}