import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://qiybodpouwaruqwhytdi.supabase.co";
const SUPABASE_KEY = "sb_publishable_BAVLxn8x0-iIbRLoMvUUjQ_IMixM39d";
const BUCKET = "files";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const $ = (id) => document.getElementById(id);

// Login and logout
$("loginBtn").onclick = async () => {
  const { error } = await supabase.auth.signInWithPassword({
    email: $("email").value,
    password: $("password").value
  });
  if (error) $("loginMsg").textContent = "Wrong email or password";
};

$("logoutBtn").onclick = () => supabase.auth.signOut();

// Show the right screen depending on login state
supabase.auth.onAuthStateChange((event, session) => {
  const loggedIn = !!session;
  $("loginBox").classList.toggle("hidden", loggedIn);
  $("appBox").classList.toggle("hidden", !loggedIn);
  if (loggedIn) loadFiles();
});

// Upload
$("uploadBtn").onclick = async () => {
  const file = $("fileInput").files[0];
  if (!file) { $("msg").textContent = "Choose a file first"; return; }

  $("msg").textContent = "Uploading...";
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(file.name, file, { upsert: true });

  if (error) {
    $("msg").textContent = "Upload failed: " + error.message;
  } else {
    $("msg").textContent = "Uploaded!";
    $("fileInput").value = "";
    loadFiles();
  }
};

// List files with download and delete buttons
async function loadFiles() {
  const list = $("fileList");
  list.innerHTML = "";

  const { data, error } = await supabase.storage.from(BUCKET).list("", {
    limit: 100,
    sortBy: { column: "name", order: "asc" }
  });
  if (error) { $("msg").textContent = error.message; return; }

  for (const item of data) {
    if (item.name === ".emptyFolderPlaceholder") continue;

    const li = document.createElement("li");

    const link = document.createElement("a");
    link.href = "#";
    link.textContent = item.name;
    link.onclick = async (e) => {
      e.preventDefault();
      const { data: signed, error: err } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(item.name, 60, { download: item.name });
      if (err) { $("msg").textContent = err.message; return; }
      window.location.href = signed.signedUrl;
    };

    const del = document.createElement("button");
    del.textContent = "Delete";
    del.className = "small delete";
    del.onclick = async () => {
      if (confirm("Delete " + item.name + "?")) {
        await supabase.storage.from(BUCKET).remove([item.name]);
        loadFiles();
      }
    };

    li.append(link, del);
    list.append(li);
  }
}