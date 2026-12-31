const $ = (id) => document.getElementById(id);
const ownReviews = Array.isArray(window.REVIEWS) ? window.REVIEWS : null;
let reviews = ownReviews ?? [];

const config = window.SITE_CONFIG ?? {};
const connected = Boolean(config.supabaseUrl && config.supabaseKey);

function callDatabase(query, options = {}) {
  const url = `${config.supabaseUrl.replace(/\/+$/, "")}/rest/v1/reviews${query}`;
  return fetch(url, {
    ...options,
    headers: { apikey: config.supabaseKey, ...options.headers },
    signal: AbortSignal.timeout(15000),
  }).then((response) => {
    if (!response.ok) throw new Error(`Database replied ${response.status}`);
    return response;
  });
}

async function loadVisitorReviews() {
  const columns = "created_at,name,type,rating,min_age,review,good,less_good,author";
  const response = await callDatabase(
    `?select=${columns}&status=eq.approved&order=created_at.desc`
  );
  const rows = await response.json();
  return rows.map(({ created_at, min_age, less_good, ...rest }) => ({
    ...rest,
    date: created_at.slice(0, 10),
    minAge: min_age,
    lessGood: less_good,
  }));
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function formatDate(date) {
  // Noon avoids the date shifting by a day in some time zones.
  const parsed = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

function createReview(item) {
  const article = element("article");

  const score = element("div", "", "score");
  const rating = Math.min(5, Math.max(1, Math.round(Number(item.rating)) || 1));
  const stars = element("span", "★".repeat(rating) + "☆".repeat(5 - rating), "stars");
  stars.setAttribute("aria-hidden", "true");
  score.append(element("strong", `${rating} out of 5`), stars);

  const body = element("div", "", "body");
  const heading = element("h2", item.name);
  if (item.example) heading.append(" ", element("span", "Example", "tag"));

  const ages = item.minAge &&
    (item.maxAge ? `Ages ${item.minAge} to ${item.maxAge}` : `Ages ${item.minAge} and up`);
  const facts = [item.author && `By ${item.author}`, item.type, ages, formatDate(item.date)];
  body.append(
    heading,
    element("p", facts.filter(Boolean).join(", "), "facts"),
    element("p", item.review)
  );

  const points = element("dl");
  for (const [label, text] of [["Good", item.good], ["Less good", item.lessGood]]) {
    if (text) points.append(element("dt", label), element("dd", text));
  }
  if (points.children.length) body.append(points);

  article.append(score, body);
  return article;
}

const sorters = {
  newest: (a, b) => String(b.date).localeCompare(String(a.date)),
  rating: (a, b) => b.rating - a.rating || sorters.newest(a, b),
  name: (a, b) => String(a.name).localeCompare(String(b.name)),
};

function render() {
  const words = $("search").value.trim().toLowerCase();
  const type = $("type").value;
  const age = Number($("age").value);

  const shown = reviews
    .filter((item) => !type || item.type === type)
    .filter((item) => !age || !item.minAge || item.minAge <= age)
    .filter((item) => !age || !item.maxAge || item.maxAge >= age)
    .filter((item) =>
      [item.name, item.type, item.author, item.review, item.good, item.lessGood]
        .join(" ").toLowerCase().includes(words))
    .sort(sorters[$("sort").value]);

  $("reviews").replaceChildren(...shown.map(createReview));
  $("count").textContent =
    reviews.length === 0 ? "No reviews yet."
    : shown.length === 0 ? "No reviews match. Try a different search, type or age."
    : shown.length === 1 ? "1 review"
    : `${shown.length} reviews`;
}

function updateTypes() {
  const selected = $("type").value;
  const types = [...new Set(reviews.map((item) => item.type).filter(Boolean))].sort();
  $("type").replaceChildren(
    new Option("All types", ""),
    ...types.map((type) => new Option(type, type))
  );
  $("type").value = selected;
}

async function sendReview(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  const message = $("form-message");
  const values = Object.fromEntries(
    [...new FormData(form)].map(([key, value]) => [key, value.trim() || null])
  );
  const { website, ...review } = values;

  if (!review.name || !review.review || review.review.length < 20) {
    message.textContent = "Add the Tonie's name and a review of at least 20 characters.";
    return;
  }

  button.disabled = true;
  message.textContent = "Sending…";
  try {
    // People can't see the "website" box, so anything that fills it in is a spam bot.
    if (!website) {
      await callDatabase("", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({
          ...review,
          rating: Number(review.rating),
          min_age: Number(review.min_age),
        }),
      });
    }
    form.reset();
    updateTonieName();
    message.textContent = "Thank you. Your review was sent and will appear once it's approved.";
  } catch {
    message.textContent = "Your review wasn't sent. Your text is still here, so please try again.";
  } finally {
    button.disabled = false;
  }
}

const tonieNames = (window.TONIES ?? "").split("\n").map((name) => name.trim()).filter(Boolean);
tonieNames.sort((a, b) => a.localeCompare(b));
$("r-pick").append(...tonieNames.map((name) => new Option(name)));

// The review is sent with whatever is in "r-name", which only shows for unlisted Tonies.
function updateTonieName() {
  const unlisted = $("r-pick").value === "other";
  $("other-name").hidden = !unlisted;
  $("r-name").required = unlisted;
  $("r-name").value = unlisted ? "" : $("r-pick").value;
}

$("r-pick").addEventListener("change", updateTonieName);

$("controls").addEventListener("input", render);
$("controls").addEventListener("submit", (event) => event.preventDefault());
$("review-form").addEventListener("submit", sendReview);
$("example-note").hidden = !reviews.some((item) => item.example);
updateTypes();
render();

if (!ownReviews) {
  console.error("reviews.js couldn't be read. Check it for a missing quote mark or comma.");
}

if (connected) {
  loadVisitorReviews()
    .then((visitorReviews) => {
      reviews = [...reviews, ...visitorReviews];
      updateTypes();
      render();
    })
    .catch(() => { $("load-error").hidden = false; });
} else {
  $("not-connected").hidden = false;
  $("review-form").querySelector("button").disabled = true;
}
