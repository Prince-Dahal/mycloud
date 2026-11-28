import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://qiybodpouwaruqwhytdi.supabase.co";
const SUPABASE_KEY = "sb_publishable_BAVLxn8x0-iIbRLoMvUUjQ_IMixM39d";
const BUCKET = "files";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (id) => document.getElementById(id);

// Each section is a folder inside the bucket
const SECTIONS = {
  photos: { folder: "photos", accept: "image/*", icon: "🖼️" },
  videos: { folder: "videos", accept: "video/*", icon: "🎬" },
  files:  { folder: "files",  accept: "",        icon: "📄" }
};
let current = "photos";

// ---------- Login / logout ----------
$("loginBtn").onclick = async () => {
  const { error } = await supabase.auth.signInWithPassword({
    email: $("email").value,
    password: $("password").value
  });
  if (error) $("loginMsg").textContent = "Wrong email or password";
};
$("logoutBtn").onclick = () => supabase.auth.signOut();

supabase.auth.onAuthStateChange((event, session) => {
  const loggedIn = !!session;
  $("loginBox").classList.toggle("hidden", loggedIn);
  $("appBox").classList.toggle("hidden", !loggedIn);
  if (loggedIn) switchSection(current);
});

// ---------- Tabs ----------
document.querySelectorAll(".tab").forEach((btn) => {
  btn.onclick = () => switchSection(btn.dataset.section);
});

function switchSection(name) {
  current = name;
  document.querySelectorAll(".tab").forEach((b) =>
    b.classList.toggle("active", b.dataset.section === name));

  // About tab shows the description instead of the file list
  const isAbout = name === "about";
  $("aboutView").classList.toggle("hidden", !isAbout);
  $("filesView").classList.toggle("hidden", isAbout);
  if (isAbout) return;

  $("fileInput").accept = SECTIONS[name].accept;
  $("fileInput").value = "";
  $("search").value = "";
  $("msg").textContent = "";
  loadFiles();
}

$("search").oninput = () => loadFiles();

// ---------- Upload (one or many files) ----------
$("uploadBtn").onclick = async () => {
  const files = [...$("fileInput").files];
  if (!files.length) { $("msg").textContent = "Choose a file first"; return; }

  const folder = SECTIONS[current].folder;
  let done = 0;
  for (const file of files) {
    $("msg").textContent = `Uploading ${done + 1} of ${files.length}...`;
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(`${folder}/${file.name}`, file, { upsert: true });
    if (error) {
      $("msg").textContent = "Upload failed: " + error.message;
      return;
    }
    done++;
  }
  $("msg").textContent = `Uploaded ${done} file(s)!`;
  $("fileInput").value = "";
  loadFiles();
};

// ---------- List ----------
function prettySize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  if (bytes < 1024 ** 3) return (bytes / 1024 / 1024).toFixed(1) + " MB";
  return (bytes / 1024 ** 3).toFixed(2) + " GB";
}

async function loadFiles() {
  const grid = $("fileList");
  grid.innerHTML = "";
  const folder = SECTIONS[current].folder;
  const query = $("search").value.toLowerCase();

  const { data, error } = await supabase.storage.from(BUCKET).list(folder, {
    limit: 200,
    sortBy: { column: "created_at", order: "desc" }
  });
  if (error) { $("msg").textContent = error.message; return; }

  const items = data.filter((i) =>
    i.name !== ".emptyFolderPlaceholder" &&
    i.id !== null &&
    i.name.toLowerCase().includes(query));

  if (!items.length) {
    grid.innerHTML = '<p class="empty">Nothing here yet.</p>';
    return;
  }

  for (const item of items) {
    const path = `${folder}/${item.name}`;
    const card = document.createElement("div");
    card.className = "item";

    // Thumbnail area
    const thumb = document.createElement("div");
    thumb.className = "thumb";
    thumb.textContent = SECTIONS[current].icon;

    if (current === "photos" || current === "videos") {
      supabase.storage.from(BUCKET).createSignedUrl(path, 3600).then(({ data: s }) => {
        if (!s) return;
        thumb.textContent = "";
        if (current === "photos") {
          const img = document.createElement("img");
          img.src = s.signedUrl;
          img.loading = "lazy";
          thumb.append(img);
        } else {
          const v = document.createElement("video");
          v.src = s.signedUrl;
          v.controls = true;
          v.preload = "metadata";
          thumb.append(v);
        }
      });
    }

    // Name, size, buttons
    const info = document.createElement("div");
    info.className = "info";

    const name = document.createElement("div");
    name.className = "name";
    name.textContent = item.name;

    const size = document.createElement("div");
    size.className = "size";
    size.textContent = prettySize(item.metadata && item.metadata.size);

    const actions = document.createElement("div");
    actions.className = "actions";

    const dl = document.createElement("button");
    dl.textContent = "Download";
    dl.className = "small";
    dl.onclick = async () => {
      const { data: s, error: err } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(path, 60, { download: item.name });
      if (err) { $("msg").textContent = err.message; return; }
      window.location.href = s.signedUrl;
    };

    const del = document.createElement("button");
    del.textContent = "Delete";
    del.className = "small delete";
    del.onclick = async () => {
      if (confirm("Delete " + item.name + "?")) {
        await supabase.storage.from(BUCKET).remove([path]);
        loadFiles();
      }
    };

    actions.append(dl, del);
    info.append(name, size, actions);
    card.append(thumb, info);
    grid.append(card);
  }
}