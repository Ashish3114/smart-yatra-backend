// Smart Yatra app.js — temple photos sourced from Wikimedia Commons.

const places = [
  {
    name: "Banke Bihari Temple",
    area: "Vrindavan",
    desc: "One of Vrindavan's most famous Krishna temples.",
    lat: 27.5835,
    lon: 77.7006,
    img: "https://commons.wikimedia.org/wiki/Special:FilePath/Banke%20Bihari%20Temple%2C%20Vrindavan%2C%20Mathura%2C%20Uttar%20Pradesh%2C%20India%20%282010%29.jpg"
  },
  {
    name: "Prem Mandir",
    area: "Vrindavan",
    desc: "Beautifully illuminated temple complex and gardens.",
    lat: 27.5726,
    lon: 77.6737,
    img: "https://commons.wikimedia.org/wiki/Special:FilePath/Prem%20mandir%20at%20vrindavan.jpg"
  },
  {
    name: "ISKCON Vrindavan",
    area: "Vrindavan",
    desc: "A popular spiritual destination with kirtan and visitors.",
    lat: 27.5744,
    lon: 77.6675,
    img: "https://commons.wikimedia.org/wiki/Special:FilePath/Shri%20Krishna%20Balaram%20Mandir.jpg"
  },
  {
    name: "Shri Krishna Janmabhoomi",
    area: "Mathura",
    desc: "Important pilgrimage destination associated with Krishna's birthplace.",
    lat: 27.5050,
    lon: 77.6737,
    img: "https://commons.wikimedia.org/wiki/Special:FilePath/Mathura%20India%20%282%29.JPG"
  },
  {
    name: "Dwarkadhish Temple",
    area: "Mathura",
    desc: "Historic temple in the heart of Mathura.",
    lat: 27.5046,
    lon: 77.6836,
    img: "https://commons.wikimedia.org/wiki/Special:FilePath/Dwarkadheesh%20Temple.jpg"
  },
  {
    name: "Govardhan",
    area: "Near Mathura",
    desc: "A sacred pilgrimage area known for Govardhan Parikrama.",
    lat: 27.4960,
    lon: 77.4620,
    img: "https://commons.wikimedia.org/wiki/Special:FilePath/1%20GOVARDHAN%20PARBAT.jpg"
  },
  {
    name: "Radha Raman Temple",
    area: "Vrindavan",
    desc: "Historic temple with a peaceful spiritual atmosphere.",
    lat: 27.5791,
    lon: 77.6988,
    img: "https://commons.wikimedia.org/wiki/Special:FilePath/Radha%20Raman%20Temple.jpg"
  },
  {
    name: "Nidhivan",
    area: "Vrindavan",
    desc: "Sacred grove and a well-known stop on the Vrindavan circuit.",
    lat: 27.5830,
    lon: 77.6990,
    img: "https://commons.wikimedia.org/wiki/Special:FilePath/Nidhivan.jpg"
  }
];

const $ = id => document.getElementById(id);

const token = () => localStorage.getItem("smartYatrtaToken");

function toast(msg) {
  $("toast").textContent = msg;
  $("toast").style.display = "block";

  clearTimeout(window._toast);

  window._toast = setTimeout(
    () => $("toast").style.display = "none",
    2800
  );
}

function authFetch(url, opts = {}) {
  opts.headers = {
    ...(opts.headers || {}),
    Authorization: `Bearer ${token()}`
  };

  return fetch(url, opts);
}


// ==============================
// RENDER TEMPLE CARDS WITH IMAGES
// ==============================

function renderPlaces() {
  const fallbackImage =
    "https://placehold.co/900x600/f3eee8/6b4b36?text=Smart+Yatra";

  $("placeGrid").innerHTML = places.map(p => `
    <article class="place-card">

      <div
        class="place-img"
        style="background:#f3eee8;overflow:hidden"
      >

        <img
          src="${p.img}"
          alt="${p.name}"
          loading="lazy"
          style="
            display:block;
            width:100%;
            height:100%;
            object-fit:cover;
          "
          onerror="this.onerror=null;this.src='${fallbackImage}'"
        >

      </div>

      <div class="place-body">

        <h3>${p.name}</h3>

        <p>${p.desc}</p>

        <div class="place-meta">

          <span>${p.area}</span>

          <a
            class="map-link"
            target="_blank"
            rel="noopener noreferrer"
            href="https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}"
          >
            Directions ↗
          </a>

        </div>

      </div>

    </article>
  `).join("");

  const options = places
    .map((p, i) => `<option value="${i}">${p.name}</option>`)
    .join("");

  $("fromPlace").innerHTML = options;
  $("toPlace").innerHTML = options;
  $("toPlace").selectedIndex = 1;

  $("reviewPlace").innerHTML = places
    .map(p => `<option>${p.name}</option>`)
    .join("");
}

renderPlaces();


// ==============================
// ROUTE FINDER
// ==============================

$("routeBtn").onclick = () => {
  const a = places[+$("fromPlace").value];
  const b = places[+$("toPlace").value];

  const R = 6371;

  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLon = (b.lon - a.lon) * Math.PI / 180;

  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * Math.PI / 180) *
    Math.cos(b.lat * Math.PI / 180) *
    Math.sin(dLon / 2) ** 2;

  const km = (
    R * 2 * Math.atan2(
      Math.sqrt(x),
      Math.sqrt(1 - x)
    )
  ).toFixed(1);

  const fare = Math.max(40, Math.round(km * 18));

  $("routeResult").innerHTML = `
    <b>${km} km</b> straight-line estimate
    <br>

    Approx. auto/cab fare:
    <b>₹${fare}–₹${fare + Math.round(km * 8)}</b>

    <br>

    <a
      target="_blank"
      rel="noopener noreferrer"
      href="https://www.google.com/maps/dir/?api=1&origin=${a.lat},${a.lon}&destination=${b.lat},${b.lon}"
    >
      Open live route in Google Maps ↗
    </a>
  `;
};


// ==============================
// LIVE WEATHER
// ==============================

$("weatherBtn").onclick = async () => {
  $("weatherResult").textContent = "Loading live weather…";

  try {
    const r = await fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=27.5726&longitude=77.6737&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=Asia%2FKolkata"
    );

    const d = await r.json();
    const c = d.current;

    $("weatherResult").innerHTML = `
      <b>${c.temperature_2m}°C</b>
      (feels ${c.apparent_temperature}°C)

      <br>

      Humidity ${c.relative_humidity_2m}%
      • Wind ${c.wind_speed_10m} km/h

      <br>

      <span class="muted">
        Live data • Vrindavan
      </span>
    `;

  } catch {
    $("weatherResult").textContent =
      "Weather service unavailable right now.";
  }
};


// ==============================
// TRIP BUDGET CALCULATOR
// ==============================

$("budgetBtn").onclick = () => {
  const days = Math.max(1, +$("days").value || 1);

  const people = Math.max(
    1,
    +$("travellers").value || 1
  );

  const daily = +$("spend").value;

  const food = people * days * daily;
  const stay = days * 1800;
  const local = days * people * 350;

  const total = food + stay + local;

  $("budgetResult").innerHTML = `
    Estimated total:
    <b>₹${total.toLocaleString("en-IN")}</b>

    <br>

    Food: ₹${food.toLocaleString("en-IN")}
    • Stay: ₹${stay.toLocaleString("en-IN")}
    • Local travel: ₹${local.toLocaleString("en-IN")}

    <br>

    <span class="muted">
      Approximate planning estimate, not a quote.
    </span>
  `;
};


// ==============================
// TRANSLATOR
// ==============================

async function translate() {
  const text = $("translateInput").value.trim();

  if (!text) {
    toast("Enter something to translate.");
    return;
  }

  $("translateOutput").textContent = "Translating…";

  try {
    const r = await fetch("/api/translate", {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        text,
        from: "en",
        to: "hi"
      })
    });

    const d = await r.json();

    $("translateOutput").textContent = d.translated;

    $("translatorStatus").textContent =
      `Source: ${d.source}`;

  } catch {
    $("translateOutput").textContent =
      "Translation unavailable. Try again.";
  }
}

$("translateBtn").onclick = translate;


document
  .querySelectorAll(".quick-phrases button")
  .forEach(b => {
    b.onclick = () => {
      $("translateInput").value = b.dataset.phrase;
      translate();
    };
  });


// ==============================
// TEXT TO SPEECH
// ==============================

$("speakBtn").onclick = () => {
  const text = $("translateOutput").textContent;

  if ("speechSynthesis" in window) {
    speechSynthesis.speak(
      new SpeechSynthesisUtterance(text)
    );
  } else {
    toast(
      "Speech output is not supported in this browser."
    );
  }
};


// ==============================
// VOICE INPUT
// ==============================

$("micBtn").onclick = () => {
  const SR =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SR) {
    toast(
      "Speech recognition is not supported here. Try Chrome."
    );
    return;
  }

  const rec = new SR();

  rec.lang = "en-US";
  rec.interimResults = false;

  $("translatorStatus").textContent =
    "Listening… speak now.";

  rec.onresult = e => {
    $("translateInput").value =
      e.results[0][0].transcript;

    $("translatorStatus").textContent =
      "Voice captured.";

    translate();
  };

  rec.onerror = () => {
    $("translatorStatus").textContent =
      "Microphone permission or speech error.";
  };

  rec.start();
};


// ==============================
// MODALS
// ==============================

function openModal(id) {
  $(id).classList.remove("hidden");
}

function closeModal(id) {
  $(id).classList.add("hidden");
}

$("authBtn").onclick = () => openModal("authModal");

$("reviewBtn").onclick = () => {
  token()
    ? openModal("reviewModal")
    : openModal("authModal");
};

document
  .querySelectorAll("[data-close]")
  .forEach(b => {
    b.onclick = () => closeModal(b.dataset.close);
  });


// ==============================
// LOGIN / REGISTER TABS
// ==============================

document.querySelectorAll(".tab").forEach(tab => {
  tab.onclick = () => {
    document.querySelectorAll(".tab").forEach(x => {
      x.classList.remove("active");
    });

    tab.classList.add("active");

    $("loginForm").classList.toggle(
      "hidden",
      tab.dataset.tab !== "login"
    );

    $("registerForm").classList.toggle(
      "hidden",
      tab.dataset.tab !== "register"
    );

    $("authMsg").textContent = "";
  };
});


// ==============================
// LOGIN
// ==============================

$("loginForm").onsubmit = async e => {
  e.preventDefault();

  $("authMsg").textContent = "Signing in…";

  const r = await fetch("/api/login", {
    method: "POST",

    headers: {
      "Content-Type": "application/json"
    },

    body: JSON.stringify({
      email: $("loginEmail").value,
      password: $("loginPassword").value
    })
  });

  const d = await r.json();

  if (!r.ok) {
    $("authMsg").textContent = d.message;
    return;
  }

  setAuth(d);

  closeModal("authModal");

  toast("Welcome back, " + d.user.name + "!");

  updateUI();
};


// ==============================
// REGISTER
// ==============================

$("registerForm").onsubmit = async e => {
  e.preventDefault();

  $("authMsg").textContent = "Creating account…";

  const r = await fetch("/api/register", {
    method: "POST",

    headers: {
      "Content-Type": "application/json"
    },

    body: JSON.stringify({
      name: $("regName").value,
      email: $("regEmail").value,
      password: $("regPassword").value
    })
  });

  const d = await r.json();

  if (!r.ok) {
    $("authMsg").textContent = d.message;
    return;
  }

  setAuth(d);

  closeModal("authModal");

  toast("Account created successfully!");

  updateUI();
};


// ==============================
// AUTHENTICATION STORAGE
// ==============================

function setAuth(d) {
  localStorage.setItem(
    "smartYatrtaToken",
    d.token
  );

  localStorage.setItem(
    "smartYatrtaUser",
    JSON.stringify(d.user)
  );
}


// ==============================
// UPDATE USER INTERFACE
// ==============================

function updateUI() {
  const u = JSON.parse(
    localStorage.getItem("smartYatrtaUser") || "null"
  );

  const logged = !!token();

  $("authBtn").classList.toggle(
    "hidden",
    logged
  );

  $("logoutBtn").classList.toggle(
    "hidden",
    !logged
  );

  $("userBadge").classList.toggle(
    "hidden",
    !logged
  );

  if (u) {
    $("userBadge").textContent =
      `Hi, ${u.name.split(" ")[0]}`;
  }
}


// ==============================
// LOGOUT
// ==============================

$("logoutBtn").onclick = () => {
  localStorage.removeItem("smartYatrtaToken");

  localStorage.removeItem("smartYatrtaUser");

  updateUI();

  toast("Logged out.");
};


// ==============================
// SUBMIT REVIEW
// ==============================

$("reviewForm").onsubmit = async e => {
  e.preventDefault();

  const r = await authFetch("/api/reviews", {
    method: "POST",

    headers: {
      "Content-Type": "application/json"
    },

    body: JSON.stringify({
      place: $("reviewPlace").value,
      rating: $("reviewRating").value,
      comment: $("reviewComment").value
    })
  });

  const d = await r.json();

  if (!r.ok) {
    toast(d.message);
    return;
  }

  closeModal("reviewModal");

  $("reviewForm").reset();

  toast("Review published!");

  loadReviews();
};


// ==============================
// LOAD REVIEWS
// ==============================

async function loadReviews() {
  const r = await fetch("/api/reviews");

  const data = await r.json();

  $("reviewsList").innerHTML = data.length
    ? data.slice(0, 6).map(x => `
        <article class="review">

          <div class="stars">
            ${"★".repeat(x.rating)}${"☆".repeat(5 - x.rating)}
          </div>

          <b>${x.place}</b>

          <p>“${escapeHtml(x.comment)}”</p>

          <small>
            ${escapeHtml(x.userName)}
            •
            ${new Date(x.createdAt).toLocaleDateString()}
          </small>

        </article>
      `).join("")
    : `
        <article class="review">
          <b>No reviews yet.</b>

          <p>
            Be the first visitor to share your experience.
          </p>
        </article>
      `;
}


// ==============================
// ESCAPE HTML
// ==============================

function escapeHtml(s) {
  return String(s).replace(
    /[&<>"']/g,
    c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[c])
  );
}


// ==============================
// INITIALIZE APP
// ==============================

loadReviews();

updateUI();


// ==============================
// SUBSCRIPTIONS
// ==============================

document.querySelectorAll(".plan").forEach(b => {
  b.onclick = async () => {
    if (!token()) {
      openModal("authModal");

      toast("Login to activate a plan.");

      return;
    }

    const r = await authFetch("/api/subscribe", {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        plan: b.dataset.plan
      })
    });

    const d = await r.json();

    toast(d.message);
  };
});