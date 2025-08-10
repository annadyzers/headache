// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAumZv-KCetQPkqrTKdoLx7cSXVurH87-s",
  authDomain: "headache-a86b2.firebaseapp.com",
  projectId: "headache-a86b2",
  storageBucket: "headache-a86b2.firebasestorage.app",
  messagingSenderId: "13505399606",
  appId: "1:13505399606:web:fe3e5b73a390250270c197",
  measurementId: "G-D9ZH4KZ1Z5"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

// --- 1) UI refs ---
const authBox = document.getElementById("authBox");
const appBox = document.getElementById("appBox");
const whoami = document.getElementById("whoami");

const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");
const loginBtn = document.getElementById("loginBtn");

const signupEmail = document.getElementById("signupEmail");
const signupPassword = document.getElementById("signupPassword");
const signupBtn = document.getElementById("signupBtn");

const logoutBtn = document.getElementById("logoutBtn");

const symptomForm = document.getElementById("symptomForm");
const dateEl = document.getElementById("date");
const painEl = document.getElementById("pain");
const symptomsEl = document.getElementById("symptoms");
const medsEl = document.getElementById("meds");
const notesEl = document.getElementById("notes");

const saveBtn = document.getElementById("saveBtn");
const exportBtn = document.getElementById("exportBtn");
const entriesList = document.getElementById("entriesList");

// local cache for export
let entries = [];

// --- 2) Helpers ---
function todayISO() {
  return new Date().toISOString().split("T")[0];
}
function resetFormToToday() {
  symptomForm.reset();
  dateEl.value = todayISO();
}
function entryToCSVRow(e) {
  // basic CSV escape for double quotes
  const esc = (s) => `"${String(s ?? "").replace(/"/g,'""')}"`;
  return `${e.date},${e.pain},${esc(e.symptoms)},${esc(e.meds)},${esc(e.notes)}\n`;
}

// --- 3) Auth state handling ---
onAuthStateChanged(auth, async (user) => {
  if (user) {
    authBox.style.display = "none";
    appBox.style.display = "";
    whoami.textContent = `Logged in as ${user.email}`;
    dateEl.value = todayISO();
    await loadEntries();
  } else {
    authBox.style.display = "";
    appBox.style.display = "none";
    entries = [];
    entriesList.innerHTML = "";
  }
});

// --- 4) Auth actions ---
loginBtn?.addEventListener("click", async () => {
  try {
    await signInWithEmailAndPassword(auth, loginEmail.value, loginPassword.value);
  } catch (e) {
    alert(e.message);
  }
});

signupBtn?.addEventListener("click", async () => {
  try {
    await createUserWithEmailAndPassword(auth, signupEmail.value, signupPassword.value);
    alert("Account created. You are now logged in.");
  } catch (e) {
    alert(e.message);
  }
});

logoutBtn?.addEventListener("click", async () => {
  await signOut(auth);
});

// --- 5) CRUD: Save + Load + Delete ---
saveBtn?.addEventListener("click", async () => {
  const user = auth.currentUser;
  if (!user) return alert("Please log in first.");

  const date = dateEl.value || todayISO();
  const pain = painEl.value;
  const symptoms = symptomsEl.value;
  const meds = medsEl.value;
  const notes = notesEl.value;

  if (!date) return alert("Please enter a date.");

  try {
    const col = collection(db, "users", user.uid, "entries");
    await addDoc(col, { date, pain, symptoms, meds, notes, createdAt: Date.now() });
    await loadEntries();
    resetFormToToday();
    alert("Entry saved!");
  } catch (e) {
    alert(e.message);
  }
});

async function loadEntries() {
  const user = auth.currentUser;
  if (!user) return;
  const col = collection(db, "users", user.uid, "entries");
  const q = query(col, orderBy("date", "desc"));
  const snap = await getDocs(q);

  entries = [];
  entriesList.innerHTML = "";
  snap.forEach((docSnap) => {
    const data = docSnap.data();
    const id = docSnap.id;
    entries.push({ id, ...data });

    const div = document.createElement("div");
    div.className = "entry";
    div.innerHTML = `
      <div class="entry-header">
        <span class="badge">${data.date}</span>
        <span class="small">Pain: ${data.pain ?? "-"}</span>
      </div>
      <div class="entry-main">
        <div><strong>Symptoms:</strong> ${data.symptoms || "-"}</div>
        <div><strong>Meds:</strong> ${data.meds || "-"}</div>
        <div><strong>Notes:</strong> ${data.notes || "-"}</div>
      </div>
      <div class="entry-actions">
        <button data-id="${id}" class="deleteBtn" type="button">Delete</button>
      </div>
    `;
    entriesList.appendChild(div);
  });

  // wire delete buttons
  document.querySelectorAll(".deleteBtn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-id");
      if (!confirm("Delete this entry?")) return;
      try {
        const user = auth.currentUser;
        await deleteDoc(doc(db, "users", user.uid, "entries", id));
        await loadEntries();
      } catch (e) {
        alert(e.message);
      }
    });
  });
}

// --- 6) Export CSV ---
exportBtn?.addEventListener("click", () => {
  if (entries.length === 0) return alert("No data to export.");
  let csv = "Date,Pain Level,Symptoms,Medications,Notes\n";
  entries.forEach(e => csv += entryToCSVRow(e));
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "symptom_log.csv";
  link.click();
});


