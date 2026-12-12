
const API_URL = "https://trendpilot-api.unityfoster791.workers.dev";

let guestId = localStorage.getItem("trendPilotGuestId");

if (!guestId) {
    guestId = crypto.randomUUID();
    localStorage.setItem("trendPilotGuestId", guestId);
}


// === DOM ===
const ideaElement = document.getElementById("idea");
const button = document.getElementById("ideaButton");
if (button) {
    button.disabled = false;
    button.textContent = "Получить идею";
    button.style.opacity = "1";
    button.style.cursor = "pointer";
}
const saveButton = document.getElementById("saveButton");
const savedIdeasElement = document.getElementById("savedIdeas");
const changeTypeButton = document.getElementById("changeTypeButton");
const typeScreen = document.getElementById("typeScreen");
const mainContent = document.getElementById("mainContent");
const typeButtons = document.querySelectorAll(".type-btn");
const genreScreen = document.getElementById("genreScreen");
const genreButtons = document.querySelectorAll(".genre-btn");
const savedSection = document.querySelector(".saved-section");
const settingsScreen = document.getElementById("settingsScreen");
const profileScreen = document.getElementById("profileScreen");


const SAVED_IDEAS_KEY = "trendPilotSavedIdeas";
const COUNT_KEY = "trendPilotCount";
const DATE_KEY = "trendPilotDate";
const IDEA_KEY = "trendPilotIdea";
const TYPE_KEY = "trendPilotType";
const FEEDBACK_KEY = "trendPilotFeedback";
const GENRE_KEY = "trendPilotGenre";
const LIMIT_KEY = "trendPilotLimitReached";

let currentGenre = localStorage.getItem(GENRE_KEY) || "all";

if (!localStorage.getItem(GENRE_KEY)) {
    localStorage.setItem(GENRE_KEY, "all");
}

let savedIdeas = JSON.parse(localStorage.getItem(SAVED_IDEAS_KEY)) || [];
let currentIdea = null;
let currentType = localStorage.getItem(TYPE_KEY) || null;
let isPro = false;
let unsubscribeUserData = null;



// === B2B-режим ===
// === B2B-режим с автоистечением 7 дней ===
const urlParams = new URLSearchParams(window.location.search);
const b2bParam = urlParams.get('b2b');
const B2B_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

if (b2bParam && b2bParam.startsWith('pilot-')) {
    localStorage.setItem('trendPilotB2B', b2bParam);
    localStorage.setItem('trendPilotB2BDate', Date.now().toString());
    if (window.goatcounter && window.goatcounter.count) {
        window.goatcounter.count({ path: 'b2b_visit_' + b2bParam, event: true });
    }
}

let b2bCode = localStorage.getItem('trendPilotB2B');
const b2bSavedDate = Number(localStorage.getItem('trendPilotB2BDate')) || 0;

// Автосброс через 7 дней
if (b2bCode && (Date.now() - b2bSavedDate) > B2B_DAYS * DAY_MS) {
    localStorage.removeItem('trendPilotB2B');
    localStorage.removeItem('trendPilotB2BDate');
    b2bCode = null;
    if (window.goatcounter && window.goatcounter.count) {
        window.goatcounter.count({ path: 'b2b_expired', event: true });
    }
}

const isB2B = Boolean(b2bCode);

// === Сброс счётчика по дате ===
const today = new Date().toISOString().split("T")[0];
if (localStorage.getItem(DATE_KEY) !== today) {
    localStorage.setItem(DATE_KEY, today);
    localStorage.setItem(COUNT_KEY, 0);
    localStorage.removeItem(LIMIT_KEY);
}

let ideasCount = Number(localStorage.getItem(COUNT_KEY)) || 0;
let limitReachedToday = localStorage.getItem(LIMIT_KEY) === "true";

// === Восстановление последней идеи ===
const savedIdeaRaw = localStorage.getItem(IDEA_KEY);

if (savedIdeaRaw && !limitReachedToday) {
    try {
        currentIdea = JSON.parse(savedIdeaRaw);
        renderIdea(currentIdea);
    } catch (e) {
        localStorage.removeItem(IDEA_KEY);
    }
}

// === Экраны ===
function showTypeScreen() {
    typeScreen.style.display = "flex";
    genreScreen.style.display = "none";
    mainContent.style.display = "none";

    window.scrollTo(0, 0);
}
function showGenreScreen() {
    typeScreen.style.display = "none";
    genreScreen.style.display = "flex";
    mainContent.style.display = "none";
}

function hideGenreScreen() {
    genreScreen.style.display = "none";
}

function showMainContent() {
    typeScreen.style.display = "none";
    mainContent.style.display = "block";

    window.scrollTo(0, 0);
}

if (!currentType) {
    showTypeScreen();
} else if (!currentGenre) {
    console.log("Тип:", currentType);
console.log("Направление:", currentGenre);
    showGenreScreen();
} else {
    showMainContent();
    updateSettingsBar();
    if (limitReachedToday && !isB2B && !isPro) {
        renderState("⏰", "Идеи на сегодня закончились", "Возвращайся завтра");
    } else if (!currentIdea) {
        renderState("🎯", "Здесь появится идея", "Нажми «Получить идею»");
        const btn = document.getElementById("ideaButton");
        if (btn) btn.classList.add("pulse");
    }
}

// === Выбор типа ===
typeButtons.forEach(btn => {
    btn.addEventListener("click", () => {
        currentType = btn.dataset.type;
        localStorage.setItem(TYPE_KEY, currentType);
        showMainContent();
        updateSettingsBar();
        if (!currentIdea) {
            renderState("🎯", "Здесь появится идея", "Нажми «Получить идею»");
            const b = document.getElementById("ideaButton");
            if (b) b.classList.add("pulse");
        }
    });
});

genreButtons.forEach(btn => {
    btn.addEventListener("click", () => {
        currentGenre = btn.dataset.genre;
        localStorage.setItem(GENRE_KEY, currentGenre);
        hideGenreScreen();
        showMainContent();
        updateSettingsBar();
        if (currentIdea) {
            renderIdea(currentIdea);
        } else {
            renderState("🎯", "Здесь появится идея", "Нажми «Получить идею»");
            const b = document.getElementById("ideaButton");
            if (b) b.classList.add("pulse");
        }
    });
});

function updateSettingsBar() {
    const typeNames = {
        video: "Видео",
        post: "Пост",
        story: "Сторис",
        audio: "Аудио"
    };

    const genreNames = {
        all: "Все направления",
        life: "Жизненная",
        game: "Игры",
        business: "Бизнес",
        sport: "Спорт",
        education: "Образование"
    };

    const typeEl = document.getElementById("currentTypeValue");
    const genreEl = document.getElementById("currentGenreValue");

    if (typeEl) typeEl.textContent = typeNames[currentType] || "—";
    if (genreEl) genreEl.textContent = genreNames[currentGenre] || "Все направления";
}


changeTypeButton.addEventListener("click", showTypeScreen);

const changeGenreButton = document.getElementById("changeGenreButton");
if (changeGenreButton) {
    changeGenreButton.addEventListener("click", showGenreScreen);
}


// === Отрисовка идеи с полями why/how/hook ===
function renderIdea(idea) {
    const typeLabels = { video: "ВИДЕО", post: "ПОСТ", story: "СТОРИС", audio: "АУДИО" };
    const genreLabels = { all: "УНИВЕРСАЛ", life: "ЖИЗНЬ", game: "ИГРЫ", business: "БИЗНЕС", sport: "СПОРТ", education: "ОБУЧЕНИЕ" };

    const typeLabel = typeLabels[idea.type] || idea.type.toUpperCase();
    const genreLabel = genreLabels[idea.genre] || "";

    ideaElement.innerHTML = `
        <div class="idea-block">
            <div class="idea-header">
                <span class="idea-tag">${typeLabel}${genreLabel ? " · " + genreLabel : ""}</span>
                <h2 class="idea-text">${idea.text}</h2>
            </div>

            <div class="idea-body">
                <div class="idea-row">
                    <span class="idea-label">Почему сработает</span>
                    <p>${idea.why}</p>
                </div>
                <div class="idea-row">
                    <span class="idea-label">Как снять</span>
                    <p>${idea.how}</p>
                </div>
                <div class="idea-row idea-row--hook">
                    <span class="idea-label">Хук</span>
                    <p>«${idea.hook}»</p>
                </div>
            </div>

            <div class="feedback">
                <button class="fb-btn" data-fb="up">👍</button>
                <button class="fb-btn" data-fb="down">👎</button>
            </div>
        </div>
    `;

    ideaElement.querySelectorAll(".fb-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const feedback = JSON.parse(localStorage.getItem(FEEDBACK_KEY)) || [];
            feedback.push({ text: idea.text, vote: btn.dataset.fb, date: today });
            localStorage.setItem(FEEDBACK_KEY, JSON.stringify(feedback));
            if (window.goatcounter && window.goatcounter.count) {
                const ideaIndex = idea.id ?? "unknown";
                window.goatcounter.count({
                    path: 'fb_' + btn.dataset.fb + '_' + idea.type + '_' + ideaIndex,
                    title: idea.text,
                    event: true
                });
            }
            btn.textContent = btn.dataset.fb === "up" ? "👍 Спасибо!" : "👎 Понял";
            btn.disabled = true;
        });
    });
}

// === Сохранённые ===
function renderSavedIdeas() {
    savedIdeasElement.innerHTML = "";

    const auth = window.FirebaseAPI?.auth;

    // 1. Если юзер НЕ вошёл — показываем кнопку входа
    
// 1. If user is NOT logged in — show consent and login

if (!auth || !auth.currentUser) {
    savedIdeasElement.innerHTML = `
        <div style="max-width:340px;margin:0 auto;">

            <div style="text-align:center;margin-bottom:18px;">
                <div id="authTitle" style="font-size:20px;font-weight:600;color:white;">
                    Сохраняй свои идеи
                </div>
                <div id="authSubtitle" style="font-size:13px;color:#888;margin-top:5px;">
                    Войди в свой аккаунт Trend Pilot
                </div>
            </div>

            <input id="authEmail" type="email" placeholder="Email"
                autocomplete="email"
                style="width:100%;padding:13px;margin-bottom:10px;border-radius:10px;
                background:#171717;color:white;border:1px solid #333;box-sizing:border-box;">

            <input id="authPassword" type="password" placeholder="Пароль"
                autocomplete="current-password"
                style="width:100%;padding:13px;margin-bottom:8px;border-radius:10px;
                background:#171717;color:white;border:1px solid #333;box-sizing:border-box;">

            <div style="text-align:right;margin-bottom:14px;">
                <button type="button" id="forgotPassword"
                    style="background:none;border:none;color:#888;font-size:12px;cursor:pointer;">
                    Забыли пароль?
                </button>
            </div>

            <label id="consentWrap" style="display:none;align-items:flex-start;gap:8px;
        color:#888;font-size:11px;line-height:1.45;margin-bottom:12px;">

        <input type="checkbox" id="privacyConsent"
        style="margin-top:2px;flex-shrink:0;">

        <span>
        Согласен на обработку персональных данных и ознакомлен с
        <a href="/privacy.html" target="_blank" rel="noopener noreferrer"
            class="auth-document-link">политикой</a>
        и
        <a href="/consent.html" target="_blank" rel="noopener noreferrer"
            class="auth-document-link">согласием</a>.
        </span>
        </label>

            <button type="button" id="authSubmit" class="auth-btn"
                style="width:100%;margin-bottom:14px;">
                Войти
            </button>

            <div style="display:flex;align-items:center;gap:12px;color:#666;font-size:12px;margin-bottom:14px;">
                <div style="height:1px;background:#333;flex:1;"></div>
                или
                <div style="height:1px;background:#333;flex:1;"></div>
            </div>

            <label id="googleConsentWrap" style="display:flex;align-items:flex-start;gap:8px;
    color:#888;font-size:11px;line-height:1.45;margin-bottom:12px;">

    <input type="checkbox" id="googlePrivacyConsent"
        style="margin-top:2px;flex-shrink:0;">

    <span>
        Согласен на обработку персональных данных и ознакомлен с
        <a href="/privacy.html" target="_blank" rel="noopener noreferrer"
            class="auth-document-link">политикой</a>
        и
        <a href="/consent.html" target="_blank" rel="noopener noreferrer"
            class="auth-document-link">согласием</a>.
    </span>
</label>

            <button type="button" id="googleLogin" class="auth-btn" style="width:100%;">
                <svg width="18" height="18" viewBox="0 0 48 48"
                    style="vertical-align:middle;margin-right:8px;">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 3.06 13.22l7.98 6.19C12.93 13.72 18.02 9.5 24 9.5z"/>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.74 7.18l7.73 6C44.43 37.86 46.98 31.7 46.98 24.55z"/>
                    <path fill="#FBBC05" d="M10.04 28.59A14.4 14.4 0 0 1 9.25 24c0-1.59.27-3.13.79-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.48-6.19z"/>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.14 1.44-4.88 2.3-8.18 2.3-5.98 0-11.07-4.22-12.96-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                </svg>
                Продолжить с Google
            </button>

            <div style="text-align:center;margin-top:18px;font-size:13px;color:#888;">
                <span id="authSwitchText">Нет аккаунта?</span>
                <button type="button" id="authSwitch"
                    style="background:none;border:none;color:white;cursor:pointer;font-weight:600;">
                    Зарегистрироваться
                </button>
            </div>

            <p id="authMessage" style="color:#aaa;font-size:13px;text-align:center;margin-top:12px;"></p>
        </div>
    `;

    const emailInput = document.getElementById("authEmail");
    const passwordInput = document.getElementById("authPassword");
    const submitBtn = document.getElementById("authSubmit");
    const message = document.getElementById("authMessage");
    const switchBtn = document.getElementById("authSwitch");
    const switchText = document.getElementById("authSwitchText");
    const title = document.getElementById("authTitle");
    const subtitle = document.getElementById("authSubtitle");
    const forgotBtn = document.getElementById("forgotPassword");
    const consentWrap = document.getElementById("consentWrap");
    const checkbox = document.getElementById("privacyConsent");

    let authMode = "login";

    function showMessage(text, color = "#aaa") {
        message.textContent = text;
        message.style.color = color;
    }

    function setMode(mode) {
        authMode = mode;

        const isLogin = mode === "login";

        title.textContent = isLogin ? "Твои идеи всегда под рукой" : "Создай аккаунт";

        subtitle.textContent = isLogin
        ? "Войди, чтобы получить доступ к сохранённым идеям"
        : "Сохраняй идеи и возвращайся к ним";
        submitBtn.textContent = isLogin ? "Войти" : "Зарегистрироваться";
        passwordInput.autocomplete = isLogin ? "current-password" : "new-password";

        forgotBtn.style.display = isLogin ? "inline-block" : "none";
        consentWrap.style.display = isLogin ? "none" : "flex";

        switchText.textContent = isLogin ? "Нет аккаунта?" : "Уже есть аккаунт?";
        switchBtn.textContent = isLogin ? "Зарегистрироваться" : "Войти";

        showMessage("");
    }

    switchBtn.addEventListener("click", () => {
        setMode(authMode === "login" ? "register" : "login");
    });

    async function saveConsent(user) {
        const { db, doc, setDoc } = window.FirebaseAPI;

        await setDoc(doc(db, "users", user.uid), {
            privacyConsent: {
                version: "1",
                acceptedAt: new Date().toISOString()
            }
        }, { merge: true });
    }

    submitBtn.addEventListener("click", async () => {
        const email = emailInput.value.trim();
        const password = passwordInput.value;

        if (!email || !password) {
            showMessage("Введи email и пароль.", "#ff7777");
            return;
        }

        if (authMode === "register" && !checkbox.checked) {
            showMessage("Подтверди согласие на обработку данных.", "#ff7777");
            return;
        }

        const api = window.FirebaseAPI;

        submitBtn.disabled = true;
        showMessage("Подождите...");

        try {
            if (authMode === "register") {
                const result = await api.createUserWithEmailAndPassword(auth, email, password);

                await saveConsent(result.user);
                await api.sendEmailVerification(result.user);

                showMessage("Аккаунт создан! Письмо для подтверждения отправлено.", "#8ee6a0");
            } else {
                await api.signInWithEmailAndPassword(auth, email, password);
            }

        } catch (e) {
            console.error("Ошибка авторизации:", e);

            const errors = {
                "auth/email-already-in-use": "Этот email уже зарегистрирован. Попробуй войти.",
                "auth/invalid-email": "Некорректный email.",
                "auth/weak-password": "Пароль должен содержать минимум 6 символов.",
                "auth/invalid-credential": "Неверный email или пароль.",
                "auth/user-disabled": "Аккаунт заблокирован.",
                "auth/too-many-requests": "Слишком много попыток. Попробуй позже.",
                "auth/network-request-failed": "Проверь подключение к интернету."
            };

            showMessage(errors[e.code] || "Не удалось выполнить действие. Попробуй ещё раз.", "#ff7777");
        } finally {
            submitBtn.disabled = false;
        }
    });

    forgotBtn.addEventListener("click", async () => {
        const email = emailInput.value.trim();

        if (!email) {
            showMessage("Сначала введи email.", "#ff7777");
            return;
        }

        try {
            await window.FirebaseAPI.sendPasswordResetEmail(auth, email);
            showMessage("Письмо для восстановления пароля отправлено.", "#8ee6a0");
        } catch (e) {
            console.error(e);
            showMessage("Не удалось отправить письмо. Проверь email.", "#ff7777");
        }
    });

    document.getElementById("googleLogin").addEventListener("click", async () => {
        try {
            const googleConsentCheckbox = document.getElementById("googlePrivacyConsent");

            if (!googleConsentCheckbox.checked) {
            showMessage("Подтверди согласие на обработку данных.", "#ff7777");
            return;
            }

            const { GoogleAuthProvider, signInWithPopup } = window.FirebaseAPI;
            const provider = new GoogleAuthProvider();
            const result = await signInWithPopup(auth, provider);

            await saveConsent(result.user);
        } catch (e) {
            console.error("Ошибка Google-входа:", e);
            showMessage("Не удалось войти через Google. Попробуй ещё раз.", "#ff7777");
        }
    });

    return;
}



    // 2. Юзер вошёл — показываем имя и "Выйти"
    const user = auth.currentUser;
    const header = document.createElement("div");
    header.classList.add("user-header");

    const userName = document.createElement("span");
    userName.classList.add("user-name");
    userName.textContent = user.displayName || user.email || "Пользователь";

    header.appendChild(userName);
    savedIdeasElement.appendChild(header);

    // 3. Если идей нет — сообщение
    if (savedIdeas.length === 0) {
        const empty = document.createElement("div");
        empty.style.color = "#888";
        empty.textContent = "Пока нет сохранённых идей";
        savedIdeasElement.appendChild(empty);
        return;
    }

    // 4. Рендер сохранённых идей
    savedIdeas.forEach((idea, index) => {
        const ideaItem = document.createElement("div");
        ideaItem.classList.add("saved-idea");

        const topRow = document.createElement("div");
        topRow.classList.add("saved-idea__row");

        const ideaText = document.createElement("div");
        ideaText.classList.add("saved-idea__text");
        ideaText.textContent = typeof idea === "string" ? idea : idea.text;
        if (typeof idea === "object") {
            ideaText.style.cursor = "pointer";
            ideaText.title = "Нажми, чтобы раскрыть";
        }

        const details = document.createElement("div");
        details.classList.add("saved-details");
        details.style.display = "none";
        if (typeof idea === "object") {
            details.innerHTML = `
                <p><strong>Почему:</strong> ${idea.why}</p>
                <p><strong>Как:</strong> ${idea.how}</p>
                <p><strong>Хук:</strong> ${idea.hook}</p>
            `;
        }

        ideaText.addEventListener("click", () => {
            details.style.display = details.style.display === "none" ? "block" : "none";
        });

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Удалить";
        deleteButton.classList.add("delete-button");
        deleteButton.addEventListener("click", (e) => {
            e.stopPropagation();
            savedIdeas.splice(index, 1);
            localStorage.setItem(SAVED_IDEAS_KEY, JSON.stringify(savedIdeas));
            renderSavedIdeas();
            if (window.FirebaseAPI?.auth?.currentUser) {
                saveUserData();
            }
        });

        topRow.appendChild(ideaText);
        topRow.appendChild(deleteButton);
        ideaItem.appendChild(topRow);
        ideaItem.appendChild(details);
        savedIdeasElement.appendChild(ideaItem);
    });
}

// === Получить идею ===
button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = "Загружаю...";

    let limitReached = false;

    try {
        const user = window.FirebaseAPI?.auth?.currentUser;
        const headers = { "X-Guest-ID": guestId };

        if (user) {
            headers.Authorization = `Bearer ${await user.getIdToken()}`;
        }

        const response = await fetch(
            
        `${API_URL}/ideas?type=${encodeURIComponent(currentType)}&genre=${encodeURIComponent(currentGenre)}`,

            { headers }
        );

        const data = await response.json();

        if (response.status === 429) {
    limitReached = true;
    limitReachedToday = true;

    localStorage.setItem(LIMIT_KEY, "true");
    localStorage.setItem(COUNT_KEY, 3);

    ideasCount = 3;

    renderState("⏰", "Идеи на сегодня закончились", "Возвращайся завтра");
    return;
}

        if (!response.ok) {
            throw new Error(data.error || "Ошибка API");
        }

        const history = JSON.parse(
            localStorage.getItem("trendPilotHistory") || "[]"
        );

        let filtered = data.ideas.filter(
            idea => !history.includes(idea.text)
        );

        if (!filtered.length) filtered = data.ideas;

        if (!filtered.length) {
            renderState("🔍", "Идеи не найдены", "Попробуй другой формат");
            return;
        }

        currentIdea = filtered[Math.floor(Math.random() * filtered.length)];
        renderIdea(currentIdea);

        const ideaBtn = document.getElementById("ideaButton");
        if (ideaBtn) ideaBtn.classList.remove("pulse");

        history.push(currentIdea.text);
        if (history.length > 5) history.shift();

        localStorage.setItem("trendPilotHistory", JSON.stringify(history));
        localStorage.setItem(IDEA_KEY, JSON.stringify(currentIdea));

        if (typeof data.remaining === "number") {
            ideasCount = 3 - data.remaining;
            localStorage.setItem(COUNT_KEY, ideasCount);
            
        }

        if (user) {
            await saveUserData();
        }

        if (window.goatcounter?.count) {
            window.goatcounter.count({
                path: "generate_idea_" + currentType,
                event: true
            });

            if (isB2B) {
                window.goatcounter.count({
                    path: "b2b_idea_" + b2bCode,
                    event: true
                });
            }
        }

    } catch (error) {
        console.error(error);
        renderState("⚠️", "Не удалось получить идею", "Попробуй ещё раз");
    } finally {
    if (limitReached) {
        button.disabled = true;
        button.textContent = "Лимит исчерпан";
        button.style.opacity = "0.5";
        button.style.cursor = "not-allowed";
    } else {
        button.disabled = false;
        button.textContent = "Получить идею";
        button.style.opacity = "1";
        button.style.cursor = "pointer";
    }
}
});

// === Сохранить ===
saveButton.addEventListener("click", () => {
    if (!currentIdea) {
    renderState("👆", "Сначала получи идею", "Нажми «Получить идею»");
    return;
}
    const exists = savedIdeas.some(i => (typeof i === "string" ? i : i.text) === currentIdea.text);
    if (exists) {
    renderState("✅", "Уже сохранено", "Эта идея есть в списке ниже");
    return;
}
    savedIdeas.push(currentIdea);
    localStorage.setItem(SAVED_IDEAS_KEY, JSON.stringify(savedIdeas));
    renderSavedIdeas();
    if (window.FirebaseAPI?.auth?.currentUser) {
    saveUserData();
}
});



    // === Firebase Auth ===
function initAuth() {
    if (!window.FirebaseAPI) {
        console.warn("Firebase API не готов");
        return;
    }

    const { auth, onAuthStateChanged } = window.FirebaseAPI;

               onAuthStateChanged(auth, (user) => {
        const accountManagementGroup = document.getElementById("accountManagementGroup");

        if (accountManagementGroup) {
            if (user) {
                accountManagementGroup.style.display = "block";
            } else {
                accountManagementGroup.style.display = "none";
            }
        }

        if (unsubscribeUserData) {
            unsubscribeUserData();
            unsubscribeUserData = null;
        }

        if (user) {
            console.log("Пользователь:", user.uid);
            loadUserData(user.uid);
        } else {
            console.log("Не авторизован");
            isPro = false;
            updateProUI(false);

            ideasCount = parseInt(localStorage.getItem(COUNT_KEY)) || 0;

            if (limitReachedToday && !isB2B && !isPro) {
    renderState("⏰", "Идеи на сегодня закончились", "Возвращайся завтра");

    const mainButton = document.getElementById("ideaButton") || button;

    if (mainButton) {
        mainButton.disabled = true;
        mainButton.textContent = "Лимит исчерпан";
        mainButton.style.opacity = "0.5";
        mainButton.style.cursor = "not-allowed";
    }
}
        }

                renderSavedIdeas();

            // Возврат к предложению Pro после авторизации
    if (user && sessionStorage.getItem("returnToPro") === "true") {
        sessionStorage.removeItem("returnToPro");

        if (typeScreen) typeScreen.style.display = "none";
        if (genreScreen) genreScreen.style.display = "none";
        if (savedSection) savedSection.style.display = "none";
        if (profileScreen) profileScreen.style.display = "none";
        if (settingsScreen) settingsScreen.style.display = "none";
        if (mainContent) mainContent.style.display = "block";

        requestAnimationFrame(() => {
            document.getElementById("proSection")?.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });
        });
    }


        if (user && sessionStorage.getItem("returnToProfile") === "true") {
            sessionStorage.removeItem("returnToProfile");

            savedSection.style.display = "none";
            profileScreen.style.display = "block";

            renderProfile();

            window.scrollTo({ top: 0, behavior: "smooth" });
        }
    });
}

window.addEventListener("load", () => {
    initAuth();
});


// Функция для переключения блоков Pro
function updateProUI(isProStatus) {
    const proSection = document.getElementById("proSection");
    const proActiveSection = document.getElementById("proActiveSection");

    if (!proSection || !proActiveSection) return;

    if (isProStatus) {
        proSection.style.setProperty("display", "none", "important");
        proActiveSection.style.setProperty("display", "block", "important");
    } else {
        proSection.style.setProperty("display", "flex", "important");
        proActiveSection.style.setProperty("display", "none", "important");
    }
}


function loadUserData(uid) {
    const { db, doc, setDoc, auth, onSnapshot } = window.FirebaseAPI;

    const userRef = doc(db, "users", uid);

    unsubscribeUserData = onSnapshot(userRef, async (snap) => {
        try {
            if (snap.exists()) {
                const data = snap.data();

                savedIdeas = data.savedIdeas || [];

                let proUntilDate = null;

                if (data.proUntil) {
                    proUntilDate = typeof data.proUntil.toDate === "function"
                        ? data.proUntil.toDate()
                        : new Date(data.proUntil);
                }

                isPro = data.isPro === true &&
                    proUntilDate !== null &&
                    !isNaN(proUntilDate.getTime()) &&
                    proUntilDate > new Date();

                updateProUI(isPro);

                const proDateElement = document.getElementById("proUntilDate");

            if (proDateElement) {
                proDateElement.textContent = isPro
                    ? proUntilDate.toLocaleDateString("ru-RU")
                    : "";
            }

            if (profileScreen?.style.display === "block") {
        renderProfile();
        }

            } else {
                const email = auth?.currentUser?.email || null;

                await setDoc(userRef, {
                    savedIdeas: [],
                    email: email,
                    isPro: false
                });

                return;
            }

            localStorage.setItem(
                SAVED_IDEAS_KEY,
                JSON.stringify(savedIdeas)
            );

            renderSavedIdeas();

            console.log("Данные пользователя обновлены из Firestore");

        } catch (e) {
            console.error("Ошибка обработки данных Firestore:", e);
        }
    }, (error) => {
        console.error("Ошибка отслеживания Firestore:", error);
    });
}



// === Firestore: сохранение данных ===
async function saveUserData() {
    const { auth, db, doc, setDoc } = window.FirebaseAPI;
    const user = auth?.currentUser;
    if (!user) return;

    try {
        await setDoc(doc(db, "users", user.uid), {
            savedIdeas: savedIdeas,
            email: user.email
        }, { merge: true });

        console.log("Сохранено в Firestore");
    } catch (e) {
        console.error("Ошибка сохранения Firestore:", e.message);
    }
}

function renderState(icon, title, subtitle, ctaText, ctaAction) {
    ideaElement.innerHTML = `
        <div class="state-block">
            <div class="state-icon">${icon}</div>
            <div class="state-title">${title}</div>
            <div class="state-subtitle">${subtitle}</div>
            ${ctaText ? `<button class="state-cta" id="stateCta">${ctaText}</button>` : ""}
        </div>
    `;

    if (ctaText && ctaAction) {
        document.getElementById("stateCta").addEventListener("click", ctaAction);
    }
}

// === PRO AUTH MODAL ===

const proAuthModal = document.getElementById("proAuthModal");
const proAuthModalLogin = document.getElementById("proAuthModalLogin");
const proAuthModalClose = document.getElementById("proAuthModalClose");
const proAuthModalCancel = document.getElementById("proAuthModalCancel");

function openProAuthModal() {
    proAuthModal?.classList.add("active");
}

function closeProAuthModal() {
    proAuthModal?.classList.remove("active");
}

proAuthModalLogin?.addEventListener("click", () => {
    closeProAuthModal();

    sessionStorage.setItem("returnToPro", "true");

    if (typeScreen) typeScreen.style.display = "none";
    if (genreScreen) genreScreen.style.display = "none";
    if (mainContent) mainContent.style.display = "none";
    if (profileScreen) profileScreen.style.display = "none";
    if (settingsScreen) settingsScreen.style.display = "none";

    if (savedSection) {
        savedSection.style.display = "block";
    }

    renderSavedIdeas();
});

proAuthModalClose?.addEventListener("click", closeProAuthModal);
proAuthModalCancel?.addEventListener("click", closeProAuthModal);

proAuthModal?.addEventListener("click", (event) => {
    if (event.target === proAuthModal) {
        closeProAuthModal();
    }
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeProAuthModal();
    }
});

    // === Оплата (ЮKassa) ===
// === Оплата (ЮKassa) ===

const payBtn = document.getElementById("payBtn");

if (payBtn) {
    payBtn.addEventListener("click", async () => {
        const auth = window.FirebaseAPI?.auth;
        const user = auth?.currentUser;

        if (!user) {
    openProAuthModal();
    return;
    }

        payBtn.disabled = true;
        payBtn.textContent = "Создаем платеж...";

        try {
            // Получаем подтверждённый Firebase ID Token
            const idToken = await user.getIdToken();

            const response = await fetch("https://trendpilot-pay.de1.netrun.io/", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${idToken}`
                },
                body: JSON.stringify({})
            });

            const data = await response.json();
            if (!response.ok) {
            throw new Error(data.error || `Ошибка сервера: ${response.status}`);
            }

        if (data.confirmation?.confirmation_url) {
        window.location.href = data.confirmation.confirmation_url;
        } else {
        console.error("Ответ сервера:", data);
        throw new Error(data.error || data.description || "Ссылка на оплату не получена");
    }
    
        } catch (e) {
            console.error("Ошибка оплаты:", e);
            alert("Не удалось создать платёж: " + e.message);
            payBtn.disabled = false;
            payBtn.textContent = "Оплатить";
        }
    });
}
 // <--- ВОТ ЭТА СКОБКА БЫЛА ПОТЕРЯНА! Она закрывает if (payBtn)

// Сброс кнопки оплаты, если пользователь вернулся на страницу из кэша (например, из ЮKassa)
window.addEventListener("pageshow", (event) => {
    if (payBtn) {
        payBtn.disabled = false;
        payBtn.textContent = "Оплатить";
    }
});

// Разбудить сервер Netrun при заходе на сайт (страховка от засыпания)
fetch("https://trendpilot-pay.de1.netrun.io/")
    .catch(() => console.log("Пинг Netrun отправлен"));

// БЕЗОПАСНАЯ ПРОВЕРКА КНОПКИ (НЕ ЛОМАЕТ САЙТ)
window.addEventListener('load', () => {
    // Ждем 1 секунду, чтобы сайт полностью загрузился и включил все кнопки
    setTimeout(() => {
        try {
            const btn = document.getElementById("ideaButton");
            if (!btn) return; // Если кнопки нет, выходим

            const isGuest = !window.FirebaseAPI?.auth?.currentUser;
            const count = parseInt(localStorage.getItem("trendPilotCount")) || 0;

            // Если гость и лимит 3+, выключаем кнопку и пишем текст
            if (isGuest && localStorage.getItem(LIMIT_KEY) === "true" && !isB2B && !isPro) {
    btn.disabled = true;
    btn.textContent = "Лимит исчерпан";
    btn.style.opacity = "0.5";
    btn.style.cursor = "not-allowed";
}
        } catch (e) {
            // Если вдруг ошибка — мы просто пишем её в консоль, а сайт продолжает работать
            console.log("Ошибка проверки лимита:", e);
        }
    }, 1000); 
});

// === TREND PILOT SIDE MENU ===

const menuToggle = document.getElementById("menuToggle");
const mainMenu = document.getElementById("mainMenu");
const menuOverlay = document.getElementById("menuOverlay");
const menuClose = document.getElementById("menuClose");

function openSideMenu() {
    mainMenu.classList.add("open");
    menuOverlay.classList.add("open");

    menuToggle.setAttribute("aria-expanded", "true");
    mainMenu.setAttribute("aria-hidden", "false");

    document.body.style.overflow = "hidden";
}

function closeSideMenu() {
    mainMenu.classList.remove("open");
    menuOverlay.classList.remove("open");

    menuToggle.setAttribute("aria-expanded", "false");
    mainMenu.setAttribute("aria-hidden", "true");

    document.body.style.overflow = "";
}

if (menuToggle && mainMenu && menuOverlay && menuClose) {
    menuToggle.addEventListener("click", openSideMenu);
    menuClose.addEventListener("click", closeSideMenu);
    menuOverlay.addEventListener("click", closeSideMenu);

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeSideMenu();
        }
    });

    mainMenu.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", closeSideMenu);
    });
}

// === MENU ACTION: CREATE IDEA ===

const createIdeaMenuButton = mainMenu?.querySelector('[data-menu-action="create"]');

// === MENU ACTION: TREND PILOT PRO ===

const proMenuButton = mainMenu?.querySelector('[data-menu-action="pro"]');

if (proMenuButton) {
    proMenuButton.addEventListener("click", () => {
        closeSideMenu();

        // Скрываем остальные экраны
        if (typeScreen) typeScreen.style.display = "none";
        if (genreScreen) genreScreen.style.display = "none";
        if (savedSection) savedSection.style.display = "none";
        if (profileScreen) profileScreen.style.display = "none";
        if (settingsScreen) settingsScreen.style.display = "none";

        // Показываем основную страницу с Pro-плашкой
        if (mainContent) mainContent.style.display = "block";

        // Выбираем нужный блок в зависимости от подписки
        const targetSection = document.getElementById(
            isPro ? "proActiveSection" : "proSection"
        );

        requestAnimationFrame(() => {
            targetSection?.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });
        });
    });
}


if (createIdeaMenuButton) {
    createIdeaMenuButton.addEventListener("click", () => {
        closeSideMenu();

        if (currentType && currentGenre) {
            showMainContent();
        } else if (currentType) {
            showGenreScreen();
        } else {
            showTypeScreen();
        }
    });
}

// === DOCUMENTS ACCORDION ===

const documentsToggle = document.getElementById("documentsToggle");
const documentsList = document.getElementById("documentsList");

if (documentsToggle && documentsList) {
    documentsToggle.addEventListener("click", () => {
        const isOpen = documentsToggle.getAttribute("aria-expanded") === "true";

        documentsToggle.setAttribute("aria-expanded", String(!isOpen));
        documentsList.classList.toggle("open", !isOpen);
    });
}

// === SAVED IDEAS SCREEN ===

const savedMenuButton = mainMenu?.querySelector('[data-menu-action="saved"]');
const createMenuButton = mainMenu?.querySelector('[data-menu-action="create"]');

if (savedMenuButton && savedSection) {
    savedMenuButton.addEventListener("click", () => {
        closeSideMenu();

        document.getElementById("typeScreen").style.display = "none";
        document.getElementById("genreScreen").style.display = "none";
        document.getElementById("mainContent").style.display = "none";

        savedSection.style.display = "block";

        renderSavedIdeas();

        window.scrollTo({ top: 0, behavior: "smooth" });
    });
}

if (createMenuButton && savedSection) {
    createMenuButton.addEventListener("click", () => {
        savedSection.style.display = "none";
    });
}

// === SETTINGS SCREEN ===

const settingsMenuButton = mainMenu?.querySelector('[data-menu-action="settings"]');
const settingsBackButton = document.getElementById("settingsBackButton");

if (settingsMenuButton && settingsScreen) {
    settingsMenuButton.addEventListener("click", () => {
        closeSideMenu();

        typeScreen.style.display = "none";
        genreScreen.style.display = "none";
        mainContent.style.display = "none";
        savedSection.style.display = "none";
        profileScreen.style.display = "none";

        settingsScreen.style.display = "block";

        window.scrollTo({ top: 0, behavior: "smooth" });
    });
}


if (settingsBackButton && settingsScreen) {
    settingsBackButton.addEventListener("click", () => {
        settingsScreen.style.display = "none";

        if (currentType && currentGenre) {
            showMainContent();
        } else if (currentType) {
            showGenreScreen();
        } else {
            showTypeScreen();
        }
    });
}

// === DELETE ACCOUNT ===

const deleteAccountButton = document.getElementById("deleteAccountButton");

const deleteAccountCard = document.getElementById("deleteAccountCard");

if (deleteAccountCard) {
    deleteAccountCard.classList.add("hidden");
}

console.log("Карточка удаления:", deleteAccountCard);
console.log("Отображение:", deleteAccountCard?.style.display);

if (deleteAccountButton) {
    deleteAccountButton.addEventListener("click", async () => {
        const confirmed = confirm(
            "Ты действительно хочешь удалить аккаунт Trend Pilot? Это действие необратимо."
        );

        if (!confirmed) return;

        const user = window.FirebaseAPI?.auth?.currentUser;

        if (!user) {
            alert("Сначала войди в аккаунт.");
            return;
        }

        deleteAccountButton.disabled = true;
        deleteAccountButton.textContent = "Удаление...";

        try {
            const provider = new window.FirebaseAPI.GoogleAuthProvider();

            await window.FirebaseAPI.reauthenticateWithPopup(user, provider);

            const token = await user.getIdToken(true);

            const response = await fetch(`${API_URL}/account/delete`, {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (!response.ok) {
                if (data.error === "recent_login_required") {
                    throw new Error("Необходимо повторно подтвердить вход через Google.");
                }

                throw new Error(data.error || "Не удалось удалить аккаунт.");
            }

            localStorage.removeItem("trendPilotSavedIdeas");

            await window.FirebaseAPI.signOut(window.FirebaseAPI.auth);

            alert("Аккаунт Trend Pilot успешно удалён.");

            window.location.reload();

        } catch (error) {
            console.error("Account deletion error:", error);

            alert(
                error.code === "auth/popup-closed-by-user"
                    ? "Подтверждение входа отменено."
                    : error.message || "Ошибка удаления аккаунта."
            );

            deleteAccountButton.disabled = false;
            deleteAccountButton.textContent = "Удалить аккаунт";
        }
    });
}


// === PROFILE SCREEN ===

const profileMenuButton = mainMenu?.querySelector('[data-menu-action="profile"]');
const profileBackButton = document.getElementById("profileBackButton");

function renderProfile() {
    const user = window.FirebaseAPI?.auth?.currentUser;

    const profileLoginButton = document.getElementById("profileLoginButton");
    const profileLogoutButton = document.getElementById("profileLogoutButton");

    if (profileLoginButton) {
        profileLoginButton.style.display = user ? "none" : "block";
    }

    if (profileLogoutButton) {
        profileLogoutButton.style.display = user ? "flex" : "none";
    }

    document.getElementById("profileEmail").textContent =
        user?.displayName || user?.email || "Не выполнен вход";

    document.getElementById("profilePlan").textContent =
        user ? (isPro ? "Trend Pilot Pro" : "Бесплатный план") : "Гостевой доступ";

    document.getElementById("profileUntil").textContent =
        user && isPro
            ? (document.getElementById("proUntilDate")?.textContent || "Загрузка...")
            : "—";
}

if (profileMenuButton && profileScreen) {
    profileMenuButton.addEventListener("click", () => {
        closeSideMenu();
        settingsScreen.style.display = "none";

        typeScreen.style.display = "none";
        genreScreen.style.display = "none";
        mainContent.style.display = "none";
        savedSection.style.display = "none";

        profileScreen.style.display = "block";

        renderProfile();

        window.scrollTo({ top: 0, behavior: "smooth" });
    });
}

if (profileBackButton && profileScreen) {
    profileBackButton.addEventListener("click", () => {
        profileScreen.style.display = "none";

        if (currentType && currentGenre) {
            showMainContent();
        } else if (currentType) {
            showGenreScreen();
        } else {
            showTypeScreen();
        }
    });
}

if (createMenuButton && profileScreen) {
    createMenuButton.addEventListener("click", () => {
        profileScreen.style.display = "none";
        settingsScreen.style.display = "none";
    });
}

if (savedMenuButton && profileScreen) {
    savedMenuButton.addEventListener("click", () => {
        profileScreen.style.display = "none";
        settingsScreen.style.display = "none";
    });
}

const profileLoginButton = document.getElementById("profileLoginButton");

if (profileLoginButton) {
    profileLoginButton.addEventListener("click", () => {
        profileScreen.style.display = "none";
        sessionStorage.setItem("returnToProfile", "true");

        typeScreen.style.display = "none";
        genreScreen.style.display = "none";
        mainContent.style.display = "none";

        savedSection.style.display = "block";

        renderSavedIdeas();

        window.scrollTo({ top: 0, behavior: "smooth" });
    });
}


// === PROFILE LOGOUT ===

const profileLogoutButton = document.getElementById("profileLogoutButton");

if (profileLogoutButton) {
    profileLogoutButton.addEventListener("click", async () => {
        const { auth, signOut } = window.FirebaseAPI;

        try {
            profileLogoutButton.disabled = true;

            await signOut(auth);

            profileScreen.style.display = "none";
            savedSection.style.display = "none";

            isPro = false;
            savedIdeas = [];

            localStorage.removeItem(SAVED_IDEAS_KEY);

            showTypeScreen();

            console.log("Пользователь вышел из аккаунта");
        } catch (error) {
            console.error("Ошибка выхода:", error);
            alert("Не удалось выйти из аккаунта. Попробуй ещё раз.");
        } finally {
            profileLogoutButton.disabled = false;
        }
    });
}