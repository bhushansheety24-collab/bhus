const chatBox = document.getElementById("chat-box");
const userInput = document.getElementById("user-input");
const sendBtn = document.getElementById("send-btn");
const fileInput = document.createElement("input");
fileInput.type = "file";
fileInput.accept = ".pdf,.txt";

let stage = 0;
let selectedJob = "";
let userSkills = [];
let requiredSkills = [];
let missingSkills = [];
let resumeText = "";

sendBtn.addEventListener("click", sendMessage);
userInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") sendMessage();
});

function addMessage(text, className = "bot-message") {
  const msg = document.createElement("div");
  msg.className = `${className} fade-in`;
  msg.innerHTML = text;
  chatBox.appendChild(msg);
  chatBox.scrollTop = chatBox.scrollHeight;
}

// 🚀 Chatbot Conversation Flow
async function sendMessage() {
  const input = userInput.value.trim();
  if (!input && stage !== 3) return; // resume upload doesn't need text input

  if (stage !== 3) addMessage(input, "user-message");
  userInput.value = "";

  // Step 1️⃣ Ask for Job Role
  if (stage === 0) {
    selectedJob = input;
    addMessage(
      `💼 Great! You’re interested in <strong>${selectedJob}</strong>.<br>Now tell me, what skills do you already have? (comma-separated, e.g. html, css, javascript)`,
      "bot-message"
    );
    stage = 1;
    return;
  }

  // Step 2️⃣ Ask for Skills
  if (stage === 1) {
    userSkills = input
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length > 0);

    if (!userSkills.length) {
      addMessage("⚠️ Please list at least one skill.", "bot-message");
      return;
    }

    addMessage(`🔍 Checking required skills for ${selectedJob}...`, "bot-message");

    requiredSkills = await fetchJobSkills(selectedJob);

    if (!requiredSkills.length) {
      addMessage("❌ Sorry, I couldn’t find skills for that job.", "bot-message");
      resetChat();
      return;
    }

    missingSkills = getMissingSkills(userSkills, requiredSkills);

    addMessage(
      `🧠 Key skills for <strong>${selectedJob}</strong>:<br>${requiredSkills
        .map(capitalize)
        .join(", ")}`,
      "bot-message"
    );

    if (missingSkills.length === 0) {
      addMessage("🎉 You already have all the major skills! Great job!", "bot-message");
    } else {
      addMessage(
        `💡 You might be missing:<br>🚀 ${missingSkills
          .map(capitalize)
          .join(", ")}<br><br>Would you like learning resources for these? (yes/no)`,
        "bot-message"
      );
    }
    stage = 2;
    return;
  }

  // Step 3️⃣ Offer Learning Resources
  if (stage === 2) {
    if (input.toLowerCase().includes("yes")) {
      addMessage("📚 Fetching top learning resources for you...", "bot-message");

      const resources = await getLearningResources(missingSkills);

      let message = "🎓 Here are some top resources:<br><br>";
      resources.forEach((r) => {
        message += `<strong>${capitalize(r.skill)}</strong><br>
        🔗 <a href="${r.youtube}" target="_blank">YouTube Playlist</a><br>
        🎓 <a href="${r.coursera}" target="_blank">Coursera Course</a><br><br>`;
      });

      addMessage(message, "bot-message");
    } else {
      addMessage("✅ No problem! You can explore them later.", "bot-message");
    }

    // Now ask for resume
    addMessage("📄 Would you like to upload your resume to check your ATS score? (yes/no)", "bot-message");
    stage = 3;
    return;
  }

  // Step 4️⃣ Resume Upload + ATS Analysis
  if (stage === 3) {
    if (input.toLowerCase().includes("yes")) {
      addMessage("📤 Please upload your resume file (PDF or TXT).", "bot-message");
      fileInput.click();
      fileInput.onchange = handleResumeUpload;
    } else {
      addMessage("✅ Okay! You can upload later if you want.", "bot-message");
      resetChat();
    }
  }
}

// 📄 Handle Resume Upload
async function handleResumeUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  addMessage(`📂 Uploaded: <strong>${file.name}</strong>`, "user-message");

  const text = await extractTextFromFile(file);
  resumeText = text.toLowerCase();

  const score = calculateATSScore(resumeText, requiredSkills);

  addMessage(
    `📊 <strong>ATS Score:</strong> ${score}%<br><br>` +
    (score >= 80
      ? "🎯 Excellent match! Your resume aligns well with this job."
      : score >= 50
      ? "⚙️ Decent match — consider adding missing skills or keywords."
      : "❗Low match — your resume lacks key skills for this job."),
    "bot-message"
  );

  resetChat();
}

// 📑 Extract text (basic for txt/pdf)
async function extractTextFromFile(file) {
  const ext = file.name.split(".").pop().toLowerCase();
  if (ext === "txt") {
    return await file.text();
  } else if (ext === "pdf") {
    return await readPDFText(file);
  }
  return "";
}

// 🧾 Read PDF text
async function readPDFText(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = async function () {
      const typedarray = new Uint8Array(this.result);
      const pdfjsLib = window["pdfjs-dist/build/pdf"];
      pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js";
      const pdf = await pdfjsLib.getDocument(typedarray).promise;
      let text = "";
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        text += content.items.map((s) => s.str).join(" ");
      }
      resolve(text);
    };
    reader.readAsArrayBuffer(file);
  });
}

// 🧮 ATS Score Calculation
function calculateATSScore(resumeText, requiredSkills) {
  const found = requiredSkills.filter((skill) =>
    resumeText.includes(skill.toLowerCase())
  ).length;
  return Math.round((found / requiredSkills.length) * 100);
}

// 🔍 Fetch job skills
async function fetchJobSkills(jobTitle) {
  try {
    const url = `https://jsearch.p.rapidapi.com/search?query=${encodeURIComponent(
      jobTitle
    )}&page=1&num_pages=1&country=us`;

    const options = {
      method: "GET",
      headers: {
        "x-rapidapi-key": "1e5f5e419cmsh64264e42aa13e91p1ba375jsn0aa28be8c54a",
        "x-rapidapi-host": "jsearch.p.rapidapi.com",
      },
    };

    const res = await fetch(url, options);
    const data = await res.json();

    const descriptions = data.data?.map((job) => job.job_description) || [];
    const allText = descriptions.join(" ").toLowerCase();

    const skillList = [
      "python", "sql", "javascript", "react", "node", "html", "css", "git",
      "typescript", "aws", "docker", "java", "api", "ui/ux", "cloud",
      "project management", "leadership", "data analysis", "communication"
    ];

    return skillList.filter((s) => allText.includes(s.toLowerCase()));
  } catch (err) {
    console.error("Error fetching:", err);
    return [];
  }
}

// 🧠 Compare Skills
function getMissingSkills(userSkills, requiredSkills) {
  return requiredSkills.filter(
    (req) => !userSkills.some((u) => fuzzyMatch(u, req))
  );
}

// 📘 Learning Resources
async function getLearningResources(skills) {
  return skills.map((skill) => {
    const q = encodeURIComponent(skill);
    return {
      skill,
      youtube: `https://www.youtube.com/results?search_query=${q}+tutorial`,
      coursera: `https://www.coursera.org/search?query=${q}`,
    };
  });
}

// 🧠 Helpers
function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function fuzzyMatch(a, b) {
  a = a.toLowerCase();
  b = b.toLowerCase();
  if (a === b || a.includes(b) || b.includes(a)) return true;
  const dist = levenshteinDistance(a, b);
  const similarity = 1 - dist / Math.max(a.length, b.length);
  return similarity > 0.6;
}

function levenshteinDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

function resetChat() {
  stage = 0;
  selectedJob = "";
  userSkills = [];
  requiredSkills = [];
  missingSkills = [];
  resumeText = "";
}
