const API_URL = "https://icanhazdadjoke.com/";

const jokeEl = document.getElementById("joke");
const button = document.getElementById("new-joke");

async function fetchJoke() {
  jokeEl.textContent = "Loading…";
  jokeEl.classList.remove("is-error");
  button.disabled = true;

  try {
    // The Accept header is required, or the API returns an HTML page.
    const response = await fetch(API_URL, {
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    const data = await response.json();
    jokeEl.textContent = `"${data.joke}"`;
  } catch (error) {
    console.error(error);
    jokeEl.textContent = "Couldn't fetch a joke right now. Try again in a moment.";
    jokeEl.classList.add("is-error");
  } finally {
    button.disabled = false;
  }
}

button.addEventListener("click", fetchJoke);
fetchJoke();

// ---- Random user card ----
// icanhazdadjoke.com only serves jokes, so user data comes from randomuser.me.
const USER_API_URL = "https://randomuser.me/api/";

const userCard = document.getElementById("user-card");
const userButton = document.getElementById("load-user");

async function loadRandomUser() {
  userCard.textContent = "Loading…";
  userCard.classList.remove("is-error");
  userButton.disabled = true;

  try {
    // 1. Call the API
    const response = await fetch(USER_API_URL);
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    // 2. Parse the JSON
    const data = await response.json();

    // 3. Pull out the fields we need
    const user = data.results[0];
    const firstName = user.name.first;
    const lastName = user.name.last;
    const email = user.email;
    const picture = user.picture.large;

    // 4. Render the card (built with DOM methods so API text can't inject HTML)
    const img = document.createElement("img");
    img.className = "user-card__photo";
    img.src = picture;
    img.alt = `Profile picture of ${firstName} ${lastName}`;

    const name = document.createElement("p");
    name.className = "user-card__name";
    name.textContent = `${firstName} ${lastName}`;

    const emailEl = document.createElement("p");
    emailEl.className = "user-card__email";
    emailEl.textContent = email;

    userCard.replaceChildren(img, name, emailEl);
  } catch (error) {
    console.error(error);
    userCard.textContent = "Couldn't load a user right now. Try again in a moment.";
    userCard.classList.add("is-error");
  } finally {
    userButton.disabled = false;
  }
}

userButton.addEventListener("click", loadRandomUser);
loadRandomUser();

// ---- Dad joke search ----
const SEARCH_API_URL = "https://icanhazdadjoke.com/search";
const JSON_HEADERS = { Accept: "application/json" }; // without this the API returns HTML

const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const searchBtn = document.getElementById("search-btn");
const loadMoreBtn = document.getElementById("load-more-btn");
const searchStatus = document.getElementById("search-status");
const searchResults = document.getElementById("search-results");

const NETWORK_ERROR = "Couldn't reach the joke server. Please try again later.";

let currentTerm = "";
let nextPage = null;

function setLoading(isLoading) {
  searchBtn.disabled = isLoading;
  loadMoreBtn.disabled = isLoading;
  if (isLoading) showStatus("Searching for jokes...");
}

function showStatus(message, isError = false) {
  searchStatus.textContent = message;
  searchStatus.classList.toggle("is-error", isError);
}

function clearResults() {
  searchResults.replaceChildren();
  loadMoreBtn.hidden = true;
  nextPage = null;
}

function makeJokeCard(text) {
  const card = document.createElement("article");
  card.className = "result-card";
  card.textContent = text; // textContent so API text can't inject HTML
  return card;
}

// `async` means this function always returns a Promise, and lets us use
// `await` inside it to pause until a slow task (like a network request) is done.
async function getJson(url) {
  // `await` pauses here until the server answers. Meanwhile the browser stays
  // responsive: the page doesn't freeze while we wait.
  // `fetch` only rejects (throws) if the network itself fails, e.g. you're offline.
  const response = await fetch(url, { headers: JSON_HEADERS });

  // A 404 or 500 still counts as a "successful" fetch, so we check `ok`
  // ourselves and throw, which jumps straight to the caller's `catch` block.
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  // Reading the body is also asynchronous, so `.json()` returns a Promise too.
  // Returning it from an async function means the caller's `await` gets the data.
  return response.json();
}

async function searchJokes(term, page) {
  // This runs immediately, before any waiting, so the loading message
  // appears and the buttons are disabled the moment the user clicks.
  setLoading(true);

  // `try` holds the code that might fail. If anything inside throws
  // (network down, bad status), JavaScript skips to `catch`.
  try {
    const url = `${SEARCH_API_URL}?term=${encodeURIComponent(term)}&limit=5&page=${page}`;

    // `await` pauses searchJokes until getJson finishes, then `data` holds the
    // parsed JSON object. Without `await`, `data` would be an unfinished Promise.
    const data = await getJson(url);

    // Everything from here down only runs after the data has arrived.

    if (data.total_jokes === 0) {
      showStatus(`No dad jokes found for '${term}'. Try another word!`);
      return;
    }

    const jokeWord = data.total_jokes === 1 ? "joke" : "jokes";
    showStatus(`Found ${data.total_jokes} ${jokeWord} about '${term}'`);
    data.results.forEach((result) => {
      searchResults.append(makeJokeCard(result.joke));
    });

    nextPage = data.next_page > data.current_page ? data.next_page : null;
    loadMoreBtn.hidden = nextPage === null;
  } catch (error) {
    // Any error thrown while awaiting lands here.
    console.error(error);
    showStatus(NETWORK_ERROR, true);
  } finally {
    // `finally` always runs: after success, after an error, and even after
    // the early `return` above, so the buttons can never stay stuck disabled.
    setLoading(false);
  }
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const term = searchInput.value.trim();
  clearResults();

  if (term === "") {
    showStatus("Please type a word to search.", true);
    return;
  }

  currentTerm = term;
  // We don't `await` here: the handler just starts the search and finishes.
  // searchJokes updates the page itself when the data arrives.
  searchJokes(currentTerm, 1);
});

loadMoreBtn.addEventListener("click", () => {
  if (nextPage !== null) {
    searchJokes(currentTerm, nextPage); // appends, doesn't clear
  }
});
