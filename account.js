import { AUTH_EVENTS, getUser, handleAuthCallback, login, logout, onAuthChange, signup } from "@netlify/identity";

const element = id => document.getElementById(id);
const views = ["loading", "home", "signup", "login", "confirm", "dash"];
const errors = ["signupErr", "loginErr", "logoutErr"];
let activeView = "loading";

function show(view) {
  if (view === activeView) return;
  activeView = view;
  for (const id of views) element(id).classList.toggle("hide", id !== view);
  const heading = element(view).querySelector("h1, h2");
  if (heading) {
    heading.tabIndex = -1;
    heading.focus();
  }
}

function showError(id, message) {
  const alert = element(id);
  alert.textContent = message;
  alert.classList.remove("hide");
}

function authError(error, action) {
  if (error.status === 429) return "অনেকবার চেষ্টা হয়েছে। একটু পরে আবার চেষ্টা করো। / Try again later.";
  if (action === "signup" && error.status === 403) return "এখন নতুন অ্যাকাউন্ট খোলা যাচ্ছে না। / Signups are closed.";
  if (action === "login" && /confirm|verif/i.test(error.message)) {
    return "প্রথমে ইমেইলের লিঙ্কে ক্লিক করে অ্যাকাউন্ট চালু করো। / Confirm your email first.";
  }
  if (action === "login" && [400, 401, 403].includes(error.status)) {
    return "ইমেইল বা পাসওয়ার্ড ভুল। / Incorrect email or password.";
  }
  if (action === "signup" && [400, 409, 422].includes(error.status)) {
    return "ইমেইল ও পাসওয়ার্ড দেখে আবার চেষ্টা করো। অ্যাকাউন্ট থাকলে লগইন করো। / Check your details, or log in if you already have an account.";
  }
  return "কাজটি সম্পন্ন হয়নি। সংযোগ দেখে আবার চেষ্টা করো। / Check your connection and try again.";
}

function showDashboard(user) {
  const grade = Number(user.userMetadata?.student_class);
  const hasGrade = Number.isInteger(grade) && grade >= 5 && grade <= 12;
  element("welcome").textContent = `Welcome, ${user.name || "Student"} 👋`;
  element("clsPill").textContent = hasGrade ? `Class ${grade} / শ্রেণি ${grade}` : "";
  element("clsPill").classList.toggle("hide", !hasGrade);
  show("dash");
}

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => {
    for (const id of errors) element(id).classList.add("hide");
    show(button.dataset.go);
  });
});

for (let grade = 5; grade <= 12; grade++) {
  const option = document.createElement("option");
  option.value = String(grade);
  option.textContent = `Class ${grade} / শ্রেণি ${grade}`;
  element("sClass").append(option);
}

element("signupForm").addEventListener("submit", async event => {
  event.preventDefault();
  const button = element("signupBtn");
  if (button.disabled) return;
  element("signupErr").classList.add("hide");
  const name = element("sName").value.trim();
  const email = element("sEmail").value.trim();
  const password = element("sPass").value;
  const grade = Number(element("sClass").value);
  if (!name) return showError("signupErr", "নাম লেখো। / Enter your name.");
  if (!Number.isInteger(grade) || grade < 5 || grade > 12) {
    return showError("signupErr", "শ্রেণি বেছে নাও। / Select your class.");
  }

  button.disabled = true;
  try {
    const user = await signup(email, password, { full_name: name, student_class: grade });
    event.target.reset();
    if (user.emailVerified) {
      showDashboard(user);
    } else {
      element("lEmail").value = email;
      show("confirm");
    }
  } catch (error) {
    showError("signupErr", authError(error, "signup"));
  } finally {
    button.disabled = false;
  }
});

element("loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  const button = element("loginBtn");
  if (button.disabled) return;
  element("loginErr").classList.add("hide");
  button.disabled = true;
  try {
    const user = await login(element("lEmail").value.trim(), element("lPass").value);
    event.target.reset();
    showDashboard(user);
  } catch (error) {
    showError("loginErr", authError(error, "login"));
  } finally {
    button.disabled = false;
  }
});

element("logoutBtn").addEventListener("click", async event => {
  const button = event.currentTarget;
  element("logoutErr").classList.add("hide");
  button.disabled = true;
  try {
    await logout();
    show("home");
  } catch (error) {
    showError("logoutErr", authError(error));
  } finally {
    button.disabled = false;
  }
});

const callback = new URLSearchParams(location.hash.slice(1));
if (callback.has("confirmation_token") && !callback.has("access_token")) {
  try {
    const result = await handleAuthCallback();
    if (result?.user) showDashboard(result.user);
  } catch {
    show("login");
    showError("loginErr", "ইমেইল নিশ্চিত করা যায়নি। লিঙ্কটি দেখে আবার চেষ্টা করো। / Could not confirm your email. Check the link and try again.");
  }
}

if (activeView === "loading") {
  const user = await getUser();
  if (user) showDashboard(user);
  else show("home");
}

onAuthChange((event, user) => {
  if (event === AUTH_EVENTS.LOGOUT) show("home");
  if (event === AUTH_EVENTS.LOGIN && user) showDashboard(user);
});
