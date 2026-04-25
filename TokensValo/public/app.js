const state = {
  token: localStorage.getItem("skillArenaToken"),
  user: JSON.parse(localStorage.getItem("skillArenaUser") || "null"),
  route: localStorage.getItem("skillArenaRoute") || "auth"
};

const API_BASE =
  window.location.protocol === "file:" || window.location.port !== "3000" ? "http://localhost:3000" : "";
let toastTimer;
const DEMO_STORAGE_KEY = "skillArenaDemoState";

const elements = {
  views: [...document.querySelectorAll("[data-view]")],
  routeButtons: [...document.querySelectorAll("[data-route]")],
  authPanelButtons: [...document.querySelectorAll("[data-auth-panel]")],
  authCards: [...document.querySelectorAll("[data-auth-card]")],
  sessionState: document.querySelector("#sessionState"),
  topAuthButton: document.querySelector("#topAuthButton"),
  logoutButton: document.querySelector("#logoutButton"),
  gameSelectButton: document.querySelector("#gameSelectButton"),
  playerSearch: document.querySelector("#playerSearch"),
  registerForm: document.querySelector("#registerForm"),
  loginForm: document.querySelector("#loginForm"),
  refreshWalletButton: document.querySelector("#refreshWalletButton"),
  depositForm: document.querySelector("#depositForm"),
  createMatchForm: document.querySelector("#createMatchForm"),
  joinMatchForm: document.querySelector("#joinMatchForm"),
  resultForm: document.querySelector("#resultForm"),
  clearLogButton: document.querySelector("#clearLogButton"),
  appToast: document.querySelector("#appToast"),
  availableBalance: document.querySelector("#availableBalance"),
  lockedBalance: document.querySelector("#lockedBalance"),
  userLine: document.querySelector("#userLine"),
  responseLog: document.querySelector("#responseLog")
};

const protectedRoutes = new Set(["dashboard", "wallet", "matches", "settlement"]);

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function writeLog(payload) {
  if (elements.responseLog) {
    elements.responseLog.textContent = JSON.stringify(payload, null, 2);
  }
}

function notify(message, type = "info") {
  if (!elements.appToast) return;

  window.clearTimeout(toastTimer);
  elements.appToast.textContent = message;
  elements.appToast.classList.toggle("error", type === "error");
  elements.appToast.classList.add("visible");

  toastTimer = window.setTimeout(() => {
    elements.appToast.classList.remove("visible");
  }, 3200);
}

function getErrorMessage(error) {
  if (error?.error?.code === "INVALID_CREDENTIALS") {
    return "Email or password is wrong. Create an account first if this user does not exist.";
  }

  return error?.error?.message || error?.message || "Action failed";
}

function money(value) {
  return Number.parseFloat(value || 0).toFixed(4);
}

function newId() {
  if (window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }

  return `demo-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readDemoState() {
  return JSON.parse(
    localStorage.getItem(DEMO_STORAGE_KEY) ||
      JSON.stringify({
        users: [],
        wallets: {},
        matches: []
      })
  );
}

function writeDemoState(nextState) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(nextState));
}

function presentDemoUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    kycStatus: "PENDING",
    createdAt: user.createdAt
  };
}

function demoSession(user) {
  return {
    user: presentDemoUser(user),
    token: `demo.${user.id}.${Date.now()}`
  };
}

function currentDemoUserId() {
  return state.user?.id;
}

function ensureDemoWallet(demoState, userId) {
  if (!demoState.wallets[userId]) {
    demoState.wallets[userId] = {
      id: newId(),
      userId,
      availableBalance: "0.0000",
      lockedBalance: "0.0000",
      updatedAt: new Date().toISOString()
    };
  }

  return demoState.wallets[userId];
}

function demoApi(path, options = {}) {
  const method = options.method || "GET";
  const body = options.body || {};
  const demoState = readDemoState();
  const now = new Date().toISOString();

  if (path === "/login" && method === "POST") {
    const email = body.email.toLowerCase();
    let user = demoState.users.find((candidate) => candidate.email === email);

    if (!user) {
      user = {
        id: newId(),
        username: email.split("@")[0] || "player",
        email,
        createdAt: now
      };
      demoState.users.push(user);
      ensureDemoWallet(demoState, user.id);
      writeDemoState(demoState);
    }

    notify("Backend offline: demo login enabled.");
    return demoSession(user);
  }

  if (path === "/register" && method === "POST") {
    const email = body.email.toLowerCase();
    let user = demoState.users.find((candidate) => candidate.email === email);

    if (!user) {
      user = {
        id: newId(),
        username: body.username,
        email,
        createdAt: now
      };
      demoState.users.push(user);
    }

    ensureDemoWallet(demoState, user.id);
    writeDemoState(demoState);
    notify("Backend offline: demo account ready.");
    return demoSession(user);
  }

  const userId = currentDemoUserId();

  if (!userId) {
    throw { error: { code: "LOGIN_REQUIRED", message: "Login first." } };
  }

  if (path === "/wallet" && method === "GET") {
    const wallet = ensureDemoWallet(demoState, userId);
    writeDemoState(demoState);
    return { wallet };
  }

  if (path === "/deposit" && method === "POST") {
    const wallet = ensureDemoWallet(demoState, userId);
    wallet.availableBalance = money(Number(wallet.availableBalance) + Number(body.amount));
    wallet.updatedAt = now;
    writeDemoState(demoState);
    return {
      wallet,
      ledgerEntry: {
        id: newId(),
        userId,
        amount: money(body.amount),
        type: "DEPOSIT",
        referenceId: body.referenceId || newId(),
        createdAt: now
      }
    };
  }

  if (path === "/matches" && method === "POST") {
    const match = {
      id: newId(),
      entryFee: money(body.entryFee),
      prizePool: "0.0000",
      platformFee: "0.0000",
      status: "WAITING",
      maxParticipants: Number(body.maxParticipants || 2),
      createdBy: userId,
      createdAt: now,
      participants: []
    };
    demoState.matches.push(match);
    writeDemoState(demoState);
    return { match };
  }

  const joinMatch = path.match(/^\/matches\/(.+)\/join$/);
  if (joinMatch && method === "POST") {
    const match = demoState.matches.find((candidate) => candidate.id === joinMatch[1]);

    if (!match) {
      throw { error: { code: "MATCH_NOT_FOUND", message: "Demo match not found." } };
    }

    const wallet = ensureDemoWallet(demoState, userId);
    const entryFee = Number(match.entryFee);

    if (Number(wallet.availableBalance) < entryFee) {
      throw { error: { code: "INSUFFICIENT_FUNDS", message: "Deposit demo funds before joining." } };
    }

    if (!match.participants.some((participant) => participant.userId === userId)) {
      wallet.availableBalance = money(Number(wallet.availableBalance) - entryFee);
      wallet.lockedBalance = money(Number(wallet.lockedBalance) + entryFee);
      wallet.updatedAt = now;
      match.prizePool = money(Number(match.prizePool) + entryFee);
      match.participants.push({ id: newId(), matchId: match.id, userId, result: "PENDING", joinedAt: now });
    }

    if (match.participants.length >= match.maxParticipants) {
      match.status = "ONGOING";
    }

    writeDemoState(demoState);
    return { match, wallet };
  }

  const resultMatch = path.match(/^\/matches\/(.+)\/result$/);
  if (resultMatch && method === "POST") {
    const match = demoState.matches.find((candidate) => candidate.id === resultMatch[1]);

    if (!match) {
      throw { error: { code: "MATCH_NOT_FOUND", message: "Demo match not found." } };
    }

    const winner = match.participants.find((participant) => participant.userId === body.winnerUserId);

    if (!winner) {
      throw { error: { code: "INVALID_WINNER", message: "Winner must be a demo participant." } };
    }

    const platformFee = Number(match.prizePool) * 0.1;
    const winnerPayout = Number(match.prizePool) - platformFee;

    match.participants.forEach((participant) => {
      const wallet = ensureDemoWallet(demoState, participant.userId);
      const entryFee = Number(match.entryFee);
      wallet.lockedBalance = money(Math.max(0, Number(wallet.lockedBalance) - entryFee));
      wallet.updatedAt = now;

      if (participant.userId === body.winnerUserId) {
        wallet.availableBalance = money(Number(wallet.availableBalance) + winnerPayout);
        participant.result = "WIN";
      } else {
        participant.result = "LOSE";
      }
    });

    match.status = "FINISHED";
    match.platformFee = money(platformFee);
    match.finishedAt = now;
    writeDemoState(demoState);
    return { match };
  }

  throw { error: { code: "DEMO_UNSUPPORTED", message: "This action is not available in demo mode." } };
}

function showAuthPanel(name) {
  elements.authCards.forEach((card) => {
    card.classList.toggle("active", card.dataset.authCard === name);
  });
}

function navigate(route) {
  const nextRoute = protectedRoutes.has(route) && !state.token ? "auth" : route;

  if (nextRoute === "auth" && protectedRoutes.has(route) && !state.token) {
    notify("Login first to access that section.", "error");
  }

  state.route = nextRoute;
  localStorage.setItem("skillArenaRoute", nextRoute);

  elements.views.forEach((view) => {
    view.classList.toggle("active", view.dataset.view === nextRoute);
  });

  elements.routeButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.route === nextRoute);
  });

  if (nextRoute === "wallet" && state.token) {
    refreshWallet().catch((error) => writeLog(error));
  }
}

function setSession({ token, user }) {
  state.token = token;
  state.user = user;
  localStorage.setItem("skillArenaToken", token);
  localStorage.setItem("skillArenaUser", JSON.stringify(user));
  renderSession();
}

function clearSession() {
  state.token = null;
  state.user = null;
  localStorage.removeItem("skillArenaToken");
  localStorage.removeItem("skillArenaUser");
  renderSession();
  navigate("auth");
}

function renderSession() {
  const signedIn = Boolean(state.token && state.user);

  elements.sessionState.textContent = signedIn ? "Signed in" : "Signed out";
  elements.sessionState.classList.toggle("active", signedIn);
  elements.topAuthButton.textContent = signedIn ? "Dashboard" : "Login";
  elements.logoutButton.classList.toggle("is-hidden", !signedIn);

  if (signedIn) {
    elements.userLine.textContent = `${state.user.username} - ${state.user.id}`;
  } else {
    elements.userLine.textContent = "No user";
    elements.availableBalance.textContent = "0.0000";
    elements.lockedBalance.textContent = "0.0000";
  }
}

async function api(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined
    });
  } catch (_error) {
    return demoApi(path, options);
  }

  const body = await response.json().catch(() => ({}));

  if (response.status >= 500) {
    notify("Backend error: demo mode enabled.", "error");
    return demoApi(path, options);
  }

  if (!response.ok) {
    if (response.status === 401) {
      clearSession();
    }

    throw body;
  }

  return body;
}

async function refreshWallet() {
  const result = await api("/wallet");
  elements.availableBalance.textContent = result.wallet.availableBalance;
  elements.lockedBalance.textContent = result.wallet.lockedBalance;
  writeLog(result);
  notify("Wallet updated.");
  return result;
}

function attachForm(form, handler) {
  if (!form) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    try {
      const result = await handler(formData(form), form);
      writeLog(result);
    } catch (error) {
      writeLog(error);
      notify(getErrorMessage(error), "error");
    }
  });
}

function requireSession() {
  if (!state.token) {
    writeLog({ error: { code: "LOGIN_REQUIRED", message: "Login first to use this action." } });
    notify("Login first to use this action.", "error");
    navigate("auth");
    return false;
  }

  return true;
}

attachForm(elements.registerForm, async (data, form) => {
  const result = await api("/register", {
    method: "POST",
    body: data
  });

  setSession(result);
  notify(`Welcome, ${result.user.username}.`);
  form.reset();
  navigate("dashboard");
  return result;
});

attachForm(elements.loginForm, async (data, form) => {
  const result = await api("/login", {
    method: "POST",
    body: data
  });

  setSession(result);
  notify(`Welcome back, ${result.user.username}.`);
  form.reset();
  navigate("dashboard");
  return result;
});

attachForm(elements.depositForm, async (data, form) => {
  if (!requireSession()) return {};

  const body = { amount: data.amount };

  if (data.referenceId) {
    body.referenceId = data.referenceId;
  }

  const result = await api("/deposit", {
    method: "POST",
    body
  });

  elements.availableBalance.textContent = result.wallet.availableBalance;
  elements.lockedBalance.textContent = result.wallet.lockedBalance;
  form.reset();
  notify("Deposit completed.");
  return result;
});

attachForm(elements.createMatchForm, async (data, form) => {
  if (!requireSession()) return {};

  const result = await api("/matches", {
    method: "POST",
    body: {
      entryFee: data.entryFee,
      maxParticipants: Number(data.maxParticipants)
    }
  });

  form.reset();
  form.elements.maxParticipants.value = "2";
  notify("Match created.");
  return result;
});

attachForm(elements.joinMatchForm, async (data, form) => {
  if (!requireSession()) return {};

  const result = await api(`/matches/${data.matchId}/join`, {
    method: "POST",
    body: {}
  });

  if (result.wallet) {
    elements.availableBalance.textContent = result.wallet.availableBalance;
    elements.lockedBalance.textContent = result.wallet.lockedBalance;
  }

  form.reset();
  notify("Joined match.");
  return result;
});

attachForm(elements.resultForm, async (data, form) => {
  if (!requireSession()) return {};

  const result = await api(`/matches/${data.matchId}/result`, {
    method: "POST",
    body: {
      winnerUserId: data.winnerUserId
    }
  });

  form.reset();
  notify("Match settled.");
  return result;
});

document.addEventListener("click", (event) => {
  const routeButton = event.target.closest("[data-route]");
  if (routeButton) {
    navigate(routeButton.dataset.route);
    return;
  }

  const authPanelButton = event.target.closest("[data-auth-panel]");
  if (authPanelButton) {
    showAuthPanel(authPanelButton.dataset.authPanel);
  }
});

elements.topAuthButton.addEventListener("click", () => {
  navigate(state.token ? "dashboard" : "auth");
});

elements.logoutButton.addEventListener("click", () => {
  clearSession();
  writeLog({});
});

elements.refreshWalletButton.addEventListener("click", async () => {
  if (!requireSession()) return;

  try {
    await refreshWallet();
  } catch (error) {
    writeLog(error);
  }
});

elements.clearLogButton.addEventListener("click", () => {
  writeLog({});
});

elements.gameSelectButton.addEventListener("click", () => {
  writeLog({ game: "Valorant", status: "selected" });
  notify("Valorant selected.");
});

elements.playerSearch.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  writeLog({ search: elements.playerSearch.value.trim(), hint: "Search UI is ready for a players endpoint." });
  notify("Search captured.");
});

renderSession();
showAuthPanel("login");
navigate(state.token ? state.route === "auth" ? "dashboard" : state.route : "auth");

if (state.token) {
  refreshWallet().catch((error) => writeLog(error));
}
