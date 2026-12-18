
/* ==========================================
   CINEWORLD
   MOVIES AND TV SERIES DISCOVERY WEBSITE
   ========================================== */


/* ==========================================
   1. API CONFIGURATION
   ========================================== */

// Replace this with your own TMDB API key.

const API_KEY = "1394bfd6fb94bb7a38ac3e74e3288860";

const API_URL = "https://api.themoviedb.org/3";

const IMAGE_URL = "https://image.tmdb.org/t/p/w500";


// Main application state

let moviePage = 1;
let seriesPage = 1;

let selectedCountry = "";
let selectedMovieGenre = "";
let selectedSeriesGenre = "";

let currentMovieSearch = "";
let currentSeriesSearch = "";

let movieSort = "popular";

let countries = [];

let movieGenres = [];
let seriesGenres = [];


// Load saved favorites from the browser

let favorites = [];

try {
    favorites = JSON.parse(
        localStorage.getItem("cineworldFavorites")
    ) || [];
} catch (error) {
    favorites = [];
}


/* ==========================================
   2. HTML ELEMENTS
   ========================================== */

const trendingContainer =
    document.getElementById("trendingContainer");

const movieContainer =
    document.getElementById("movieContainer");

const seriesContainer =
    document.getElementById("seriesContainer");

const countryContainer =
    document.getElementById("countryContainer");

const favoriteContainer =
    document.getElementById("favoriteContainer");

const movieModal =
    document.getElementById("detailsModal");

const detailsContent =
    document.getElementById("detailsContent");


/* ==========================================
   3. API REQUEST FUNCTION
   ========================================== */

async function apiRequest(endpoint, params = {}) {

    if (
        !API_KEY ||
        API_KEY === "YOUR_TMDB_API_KEY"
    ) {
        throw new Error(
            "Please add your TMDB API key in script.js."
        );
    }

    const query = new URLSearchParams({
        api_key: API_KEY,
        language: "en-US",
        include_adult: "false",
        ...params
    });

    const response = await fetch(
        `${API_URL}${endpoint}?${query.toString()}`
    );

    if (!response.ok) {
        throw new Error(
            `API Error: ${response.status}`
        );
    }

    return await response.json();
}


/* ==========================================
   4. HELPER FUNCTIONS
   ========================================== */

function escapeHTML(value) {

    return String(value ?? "").replace(
        /[&<>"']/g,
        character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]
    );

}


function getImage(path) {

    if (path) {
        return `${IMAGE_URL}${path}`;
    }

    return "https://placehold.co/400x600/191919/ffffff?text=CineWorld";

}


function getYear(item, type) {

    const date = type === "tv"
        ? item.first_air_date
        : item.release_date;

    return date ? date.substring(0, 4) : "N/A";

}


function getTitle(item, type) {

    return type === "tv"
        ? item.name
        : item.title;

}


function getMediaType(item, defaultType) {

    return item.media_type || defaultType;

}


function showMessage(elementId, message) {

    const element = document.getElementById(elementId);

    if (element) {
        element.textContent = message;
    }

}


/* ==========================================
   5. CREATE MOVIE CARDS
   ========================================== */

function createMovieCard(item, type = "movie") {

    const title = getTitle(item, type);

    const year = getYear(item, type);

    const rating = Number(item.vote_average || 0)
        .toFixed(1);

    const image = getImage(item.poster_path);

    const isSaved = favorites.some(
        favorite =>
            favorite.id === item.id &&
            favorite.type === type
    );

    return `

        <article class="movie-card">

            <img
                class="movie-poster"
                src="${escapeHTML(image)}"
                alt="${escapeHTML(title)}"
                loading="lazy"
                onerror="this.onerror=null;this.src='https://placehold.co/400x600/191919/ffffff?text=No+Poster';"
            >

            <div class="movie-info">

                <h3 title="${escapeHTML(title)}">
                    ${escapeHTML(title)}
                </h3>

                <p class="movie-meta">
                    ${escapeHTML(year)}
                    |
                    ${type === "tv" ? "TV Series" : "Movie"}
                </p>

                <p class="movie-rating">
                    ★ ${rating}/10
                </p>

                <div class="card-actions">

                    <button
                        class="details-btn"
                        data-action="details"
                        data-id="${item.id}"
                        data-type="${type}">
                        Details
                    </button>

                    <button
                        class="fav-btn ${isSaved ? "saved" : ""}"
                        data-action="favorite"
                        data-id="${item.id}"
                        data-type="${type}"
                        aria-label="Add to favorites">
                        ${isSaved ? "♥" : "♡"}
                    </button>

                </div>

            </div>

        </article>

    `;

}


/* ==========================================
   6. DISPLAY TITLES
   ========================================== */

function displayTitles(container, results, type) {

    if (!results || results.length === 0) {

        container.innerHTML =
            '<p class="message">No results found.</p>';

        return;

    }

    container.innerHTML = results.map(item => {

        const mediaType = getMediaType(item, type);

        return createMovieCard(item, mediaType);

    }).join("");

}


/* ==========================================
   7. TRENDING MOVIES AND SERIES
   ========================================== */

async function loadTrending() {

    trendingContainer.innerHTML =
        '<p class="loading-message">Loading trending titles...</p>';

    try {

        const data = await apiRequest(
            "/trending/all/week"
        );

        const results = data.results.filter(
            item =>
                item.media_type === "movie" ||
                item.media_type === "tv"
        );

        displayTitles(
            trendingContainer,
            results.slice(0, 12),
            "movie"
        );

    } catch (error) {

        trendingContainer.innerHTML =
            `<p class="message">${escapeHTML(error.message)}</p>`;

    }

}


/* ==========================================
   8. LOAD MOVIES
   ========================================== */

async function loadMovies(reset = false) {

    if (reset) {
        moviePage = 1;
        movieContainer.innerHTML = "";
    }

    showMessage("movieMessage", "Loading movies...");

    try {

        let endpoint = "/discover/movie";

        let params = {
            page: moviePage,
            sort_by: "popularity.desc"
        };


        if (currentMovieSearch) {

            endpoint = "/search/movie";

            params = {
                query: currentMovieSearch,
                page: moviePage
            };

        } else {

            if (selectedCountry) {
                params.with_origin_country = selectedCountry;
            }

            if (selectedMovieGenre) {
                params.with_genres = selectedMovieGenre;
            }

            if (movieSort === "rating") {
                params.sort_by = "vote_average.desc";
                params["vote_count.gte"] = 100;
            }

            if (movieSort === "newest") {
                params.sort_by = "primary_release_date.desc";
                params["primary_release_date.lte"] =
                    new Date().toISOString().split("T")[0];
                params["vote_count.gte"] = 10;
            }

        }


        const data = await apiRequest(
            endpoint,
            params
        );

        const results = data.results || [];

        if (reset || moviePage === 1) {

            displayTitles(
                movieContainer,
                results,
                "movie"
            );

        } else {

            movieContainer.insertAdjacentHTML(
                "beforeend",
                results.map(
                    item => createMovieCard(item, "movie")
                ).join("")
            );

        }

        showMessage(
            "movieMessage",
            `${data.total_results || 0} matching results`
        );

        document.getElementById(
            "loadMoreMovies"
        ).style.display =
            moviePage < data.total_pages
                ? "inline-block"
                : "none";

    } catch (error) {

        showMessage("movieMessage", error.message);

    }

}


/* ==========================================
   9. LOAD TV SERIES
   ========================================== */

async function loadSeries(reset = false) {

    if (reset) {
        seriesPage = 1;
        seriesContainer.innerHTML = "";
    }

    showMessage("seriesMessage", "Loading TV series...");

    try {

        let endpoint = "/discover/tv";

        let params = {
            page: seriesPage,
            sort_by: "popularity.desc"
        };


        if (currentSeriesSearch) {

            endpoint = "/search/tv";

            params = {
                query: currentSeriesSearch,
                page: seriesPage
            };

        } else {

            if (selectedCountry) {
                params.with_origin_country = selectedCountry;
            }

            if (selectedSeriesGenre) {
                params.with_genres = selectedSeriesGenre;
            }

        }


        const data = await apiRequest(
            endpoint,
            params
        );

        const results = data.results || [];

        if (reset || seriesPage === 1) {

            displayTitles(
                seriesContainer,
                results,
                "tv"
            );

        } else {

            seriesContainer.insertAdjacentHTML(
                "beforeend",
                results.map(
                    item => createMovieCard(item, "tv")
                ).join("")
            );

        }

        showMessage(
            "seriesMessage",
            `${data.total_results || 0} matching results`
        );

        document.getElementById(
            "loadMoreSeries"
        ).style.display =
            seriesPage < data.total_pages
                ? "inline-block"
                : "none";

    } catch (error) {

        showMessage("seriesMessage", error.message);

    }

}


/* ==========================================
   10. LOAD GENRES
   ========================================== */

async function loadGenres() {

    try {

        const movieData = await apiRequest(
            "/genre/movie/list"
        );

        const seriesData = await apiRequest(
            "/genre/tv/list"
        );

        movieGenres = movieData.genres || [];
        seriesGenres = seriesData.genres || [];


        const movieSelect =
            document.getElementById("movieGenre");

        const seriesSelect =
            document.getElementById("seriesGenre");


        movieGenres.forEach(genre => {

            movieSelect.innerHTML += `
                <option value="${genre.id}">
                    ${escapeHTML(genre.name)}
                </option>
            `;

        });


        seriesGenres.forEach(genre => {

            seriesSelect.innerHTML += `
                <option value="${genre.id}">
                    ${escapeHTML(genre.name)}
                </option>
            `;

        });

    } catch (error) {

        console.error("Genre loading error:", error);

    }

}


/* ==========================================
   11. COUNTRY DATA
   ========================================== */

const countryFlags = {

    US: "🇺🇸",
    GB: "🇬🇧",
    FR: "🇫🇷",
    DE: "🇩🇪",
    KR: "🇰🇷",
    TR: "🇹🇷",
    IN: "🇮🇳",
    JP: "🇯🇵",
    CN: "🇨🇳",
    DZ: "🇩🇿",
    ES: "🇪🇸",
    IT: "🇮🇹",
    CA: "🇨🇦",
    AU: "🇦🇺",
    BR: "🇧🇷",
    MX: "🇲🇽",
    EG: "🇪🇬",
    SA: "🇸🇦",
    RU: "🇷🇺",
    TH: "🇹🇭",
    ID: "🇮🇩",
    PK: "🇵🇰",
    NG: "🇳🇬",
    AR: "🇦🇷",
    PT: "🇵🇹",
    SE: "🇸🇪",
    NO: "🇳🇴",
    NL: "🇳🇱"
};


async function loadCountries() {

    countryContainer.innerHTML =
        '<p class="loading-message">Loading countries...</p>';

    try {

        const data = await apiRequest(
            "/configuration/countries"
        );

        countries = data;

        const countrySelect =
            document.getElementById("movieCountry");

        const seriesCountry =
            document.getElementById("seriesCountry");


        countries.sort((a, b) =>
            a.english_name.localeCompare(b.english_name)
        );


        countries.forEach(country => {

            const option = `
                <option value="${country.iso_3166_1}">
                    ${escapeHTML(country.english_name)}
                </option>
            `;

            countrySelect.innerHTML += option;
            seriesCountry.innerHTML += option;

        });


        displayCountries(countries);

    } catch (error) {

        countryContainer.innerHTML =
            `<p class="message">${escapeHTML(error.message)}</p>`;

    }

}


/* ==========================================
   12. DISPLAY COUNTRIES
   ========================================== */

function displayCountries(list) {

    countryContainer.innerHTML = "";

    if (list.length === 0) {

        countryContainer.innerHTML =
            "<p>No countries found.</p>";

        return;

    }

    countryContainer.innerHTML = list.map(country => {

        const code = country.iso_3166_1;

        const flag = countryFlags[code] || "🌍";

        return `

            <div
                class="country-card"
                data-country="${code}">

                <span class="country-flag">
                    ${flag}
                </span>

                <h3>
                    ${escapeHTML(country.english_name)}
                </h3>

            </div>

        `;

    }).join("");

}


/* ==========================================
   13. COUNTRY SEARCH AND SELECTION
   ========================================== */

document.getElementById(
    "countrySearch"
).addEventListener("input", function() {

    const value = this.value.toLowerCase();

    const filtered = countries.filter(country =>
        country.english_name.toLowerCase().includes(value)
    );

    displayCountries(filtered);

});


countryContainer.addEventListener("click", function(event) {

    const card = event.target.closest(".country-card");

    if (!card) return;

    selectedCountry = card.dataset.country;

    document.getElementById(
        "movieCountry"
    ).value = selectedCountry;

    document.getElementById(
        "seriesCountry"
    ).value = selectedCountry;

    currentMovieSearch = "";
    currentSeriesSearch = "";

    document.getElementById("searchInput").value = "";
    document.getElementById("seriesSearch").value = "";

    loadMovies(true);
    loadSeries(true);

    document.getElementById("movies").scrollIntoView({
        behavior: "smooth"
    });

});


/* ==========================================
   14. MOVIE SEARCH
   ========================================== */

function searchMovies() {

    currentMovieSearch =
        document.getElementById("searchInput")
        .value.trim();

    selectedCountry = "";
    selectedMovieGenre = "";

    document.getElementById("movieCountry").value = "";
    document.getElementById("movieGenre").value = "";

    loadMovies(true);

}


document.getElementById(
    "searchButton"
).addEventListener("click", searchMovies);


document.getElementById(
    "searchInput"
).addEventListener("keydown", function(event) {

    if (event.key === "Enter") {
        searchMovies();
    }

});


/* ==========================================
   15. SERIES SEARCH
   ========================================== */

function searchSeries() {

    currentSeriesSearch =
        document.getElementById("seriesSearch")
        .value.trim();

    selectedCountry = "";
    selectedSeriesGenre = "";

    document.getElementById("seriesCountry").value = "";
    document.getElementById("seriesGenre").value = "";

    loadSeries(true);

}


document.getElementById(
    "seriesSearchButton"
).addEventListener("click", searchSeries);


document.getElementById(
    "seriesSearch"
).addEventListener("keydown", function(event) {

    if (event.key === "Enter") {
        searchSeries();
    }

});


/* ==========================================
   16. FILTER MOVIES
   ========================================== */

document.getElementById(
    "movieGenre"
).addEventListener("change", function() {

    selectedMovieGenre = this.value;
    currentMovieSearch = "";

    document.getElementById("searchInput").value = "";

    loadMovies(true);

});


document.getElementById(
    "movieCountry"
).addEventListener("change", function() {

    selectedCountry = this.value;
    currentMovieSearch = "";

    document.getElementById("searchInput").value = "";

    loadMovies(true);
    loadSeries(true);

});


document.getElementById(
    "movieSort"
).addEventListener("change", function() {

    movieSort = this.value;

    loadMovies(true);

});


document.getElementById(
    "resetFilters"
).addEventListener("click", function() {

    selectedCountry = "";
    selectedMovieGenre = "";
    currentMovieSearch = "";
    movieSort = "popular";

    document.getElementById("movieCountry").value = "";
    document.getElementById("movieGenre").value = "";
    document.getElementById("movieSort").value = "popular";
    document.getElementById("searchInput").value = "";

    loadMovies(true);
    loadSeries(true);

});


/* ==========================================
   17. FILTER SERIES
   ========================================== */

document.getElementById(
    "seriesGenre"
).addEventListener("change", function() {

    selectedSeriesGenre = this.value;
    currentSeriesSearch = "";

    document.getElementById("seriesSearch").value = "";

    loadSeries(true);

});


document.getElementById(
    "seriesCountry"
).addEventListener("change", function() {

    selectedCountry = this.value;
    currentSeriesSearch = "";

    document.getElementById("seriesSearch").value = "";

    loadSeries(true);

    document.getElementById("movieCountry").value =
        selectedCountry;

    loadMovies(true);

});


/* ==========================================
   18. LOAD MORE
   ========================================== */

document.getElementById(
    "loadMoreMovies"
).addEventListener("click", function() {

    moviePage++;
    loadMovies(false);

});


document.getElementById(
    "loadMoreSeries"
).addEventListener("click", function() {

    seriesPage++;
    loadSeries(false);

});


/* ==========================================
   19. FAVORITES
   ========================================== */

function saveFavorites() {

    localStorage.setItem(
        "cineworldFavorites",
        JSON.stringify(favorites)
    );

}


function toggleFavorite(id, type) {

    const existing = favorites.findIndex(
        item =>
            item.id === id &&
            item.type === type
    );

    if (existing >= 0) {

        favorites.splice(existing, 1);

    } else {

        favorites.push({
            id: id,
            type: type
        });

    }

    saveFavorites();

    loadFavorites();

    loadMovies(true);
    loadSeries(true);
    loadTrending();

}


async function loadFavorites() {

    favoriteContainer.innerHTML = "";

    if (favorites.length === 0) {

        showMessage(
            "favoriteMessage",
            "Your favorite movies and series will appear here."
        );

        return;

    }

    showMessage(
        "favoriteMessage",
        "Loading your favorites..."
    );


    const results = await Promise.all(

        favorites.map(async favorite => {

            try {

                const data = await apiRequest(
                    `/${favorite.type}/${favorite.id}`
                );

                return {
                    data: data,
                    type: favorite.type
                };

            } catch (error) {

                return null;

            }

        })

    );


    const validResults = results.filter(Boolean);

    favoriteContainer.innerHTML =
        validResults.map(item =>
            createMovieCard(item.data, item.type)
        ).join("");

    showMessage(
        "favoriteMessage",
        validResults.length
            ? ""
            : "No favorite titles available."
    );

}


/* ==========================================
   20. CARD BUTTON EVENTS
   ========================================== */

document.body.addEventListener("click", function(event) {

    const button = event.target.closest("[data-action]");

    if (!button) return;

    const id = Number(button.dataset.id);
    const type = button.dataset.type;

    if (button.dataset.action === "favorite") {

        toggleFavorite(id, type);

    }

    if (button.dataset.action === "details") {

        showDetails(id, type);

    }

});


/* ==========================================
   21. SHOW DETAILS
   ========================================== */

async function showDetails(id, type) {

    detailsContent.innerHTML =
        '<p class="loading-message">Loading details...</p>';

    movieModal.style.display = "flex";

    try {

        const data = await apiRequest(
            `/${type}/${id}`,
            {
                append_to_response: "credits"
            }
        );


        const title = getTitle(data, type);

        const year = getYear(data, type);

        const genres = (data.genres || [])
            .map(genre => escapeHTML(genre.name))
            .join(", ");

        const countriesText =
            (data.production_countries || [])
            .map(country =>
                escapeHTML(country.name)
            )
            .join(", ");

        const description =
            data.overview || "No description available.";

        const duration = type === "movie"
            ? `${data.runtime || "N/A"} minutes`
            : `${data.number_of_seasons || 0} Seasons`;

        const director = type === "movie"
            ? (
                data.credits?.crew?.find(
                    person => person.job === "Director"
                )?.name || "Not available"
            )
            : "TV Production";


        detailsContent.innerHTML = `

            <div class="details-layout">

                <img
                    src="${escapeHTML(getImage(data.poster_path))}"
                    alt="${escapeHTML(title)}"
                >

                <div class="details-text">

                    <h2>${escapeHTML(title)}</h2>

                    <p><strong>Type:</strong>
                        ${type === "tv" ? "TV Series" : "Movie"}
                    </p>

                    <p><strong>Year:</strong>
                        ${escapeHTML(year)}
                    </p>

                    <p><strong>Rating:</strong>
                        ★ ${Number(data.vote_average || 0).toFixed(1)}/10
                    </p>

                    <p><strong>Genres:</strong>
                        ${genres || "Not available"}
                    </p>

                    <p><strong>Country:</strong>
                        ${countriesText || "Not available"}
                    </p>

                    <p><strong>Duration:</strong>
                        ${escapeHTML(duration)}
                    </p>

                    <p><strong>Director:</strong>
                        ${escapeHTML(director)}
                    </p>

                    <p><strong>Overview:</strong>
                        ${escapeHTML(description)}
                    </p>

                </div>

            </div>

        `;

    } catch (error) {

        detailsContent.innerHTML =
            `<p>${escapeHTML(error.message)}</p>`;

    }

}


/* ==========================================
   22. CLOSE DETAILS
   ========================================== */

document.getElementById(
    "closeModal"
).addEventListener("click", function() {

    movieModal.style.display = "none";

});


movieModal.addEventListener("click", function(event) {

    if (event.target === movieModal) {

        movieModal.style.display = "none";

    }

});


document.addEventListener("keydown", function(event) {

    if (event.key === "Escape") {

        movieModal.style.display = "none";

    }

});


/* ==========================================
   23. INITIALIZE WEBSITE
   ========================================== */

async function initializeWebsite() {

    if (API_KEY === "YOUR_TMDB_API_KEY") {

        const warning = `
            Please add your TMDB API key
            inside the script.js file.
        `;

        trendingContainer.textContent = warning;
        movieContainer.textContent = warning;
        seriesContainer.textContent = warning;

        return;

    }

    await Promise.all([
        loadGenres(),
        loadCountries()
    ]);

    await Promise.all([
        loadTrending(),
        loadMovies(true),
        loadSeries(true),
        loadFavorites()
    ]);

}


initializeWebsite();
