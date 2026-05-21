const API_BASE = "https://api.green-api.com";

const $ = (id) => document.getElementById(id);

const idInstanceInput = $("idInstance");
const apiTokenInput = $("apiTokenInstance");
const phoneMessageInput = $("phoneMessage");
const messageTextInput = $("messageText");
const phoneFileInput = $("phoneFile");
const fileUrlInput = $("fileUrl");
const responseField = $("responseField");
const statusBadge = $("statusBadge");

const buttons = {
  getSettings: $("btnGetSettings"),
  getStateInstance: $("btnGetStateInstance"),
  sendMessage: $("btnSendMessage"),
  sendFileByUrl: $("btnSendFileByUrl"),
  clear: $("btnClear"),
};

function setStatus(state, text) {
  statusBadge.className = "status-badge" + (state ? " " + state : "");
  statusBadge.textContent = text;
}

function showResponse(data) {
  if (typeof data === "string") {
    responseField.value = data;
  } else {
    responseField.value = JSON.stringify(data, null, 2);
  }
}

function setLoading(isLoading) {
  Object.values(buttons).forEach((b) => {
    if (b && b !== buttons.clear) b.disabled = isLoading;
  });
  if (isLoading) setStatus("loading", "Запрос...");
}

function getCredentials() {
  const idInstance = idInstanceInput.value.trim();
  const apiTokenInstance = apiTokenInput.value.trim();

  if (!idInstance || !apiTokenInstance) {
    throw new Error("Заполните поля idInstance и apiTokenInstance");
  }
  return { idInstance, apiTokenInstance };
}

function buildChatId(rawPhone) {
  const phone = String(rawPhone || "").replace(/\D/g, "");
  if (phone.length < 10) {
    throw new Error(
      "Введите корректный номер телефона (только цифры, с кодом страны)",
    );
  }
  return `${phone}@c.us`;
}

async function callApi({ method, path, body }) {
  const { idInstance, apiTokenInstance } = getCredentials();
  const url = `${API_BASE}/waInstance${idInstance}/${path}/${apiTokenInstance}`;

  const options = {
    method,
    headers: { "Content-Type": "application/json" },
  };
  if (body) options.body = JSON.stringify(body);

  const response = await fetch(url, options);

  let data;
  const text = await response.text();
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = text;
  }

  if (!response.ok) {
    const err = new Error(`HTTP ${response.status} ${response.statusText}`);
    err.payload = data;
    throw err;
  }
  return data;
}

async function runMethod(methodName, executor) {
  try {
    setLoading(true);
    const data = await executor();
    showResponse(data);
    setStatus("success", `${methodName} · OK`);
  } catch (err) {
    const payload = {
      error: err.message,
      ...(err.payload ? { details: err.payload } : {}),
    };
    showResponse(payload);
    setStatus("error", `${methodName} · ошибка`);
  } finally {
    setLoading(false);
  }
}

async function getSettings() {
  return callApi({ method: "GET", path: "getSettings" });
}

async function getStateInstance() {
  return callApi({ method: "GET", path: "getStateInstance" });
}

async function sendMessage() {
  const chatId = buildChatId(phoneMessageInput.value);
  const message = messageTextInput.value.trim();
  if (!message) throw new Error("Введите текст сообщения");

  return callApi({
    method: "POST",
    path: "sendMessage",
    body: { chatId, message },
  });
}

async function sendFileByUrl() {
  const chatId = buildChatId(phoneFileInput.value);
  const urlFile = fileUrlInput.value.trim();
  if (!urlFile) throw new Error("Введите URL файла");

  let fileName = "file";
  try {
    const u = new URL(urlFile);
    const last = u.pathname.split("/").filter(Boolean).pop();
    if (last) fileName = decodeURIComponent(last);
  } catch {
    throw new Error("Некорректный URL файла");
  }

  return callApi({
    method: "POST",
    path: "sendFileByUrl",
    body: { chatId, urlFile, fileName },
  });
}

buttons.getSettings.addEventListener("click", () =>
  runMethod("getSettings", getSettings),
);

buttons.getStateInstance.addEventListener("click", () =>
  runMethod("getStateInstance", getStateInstance),
);

buttons.sendMessage.addEventListener("click", () =>
  runMethod("sendMessage", sendMessage),
);

buttons.sendFileByUrl.addEventListener("click", () =>
  runMethod("sendFileByUrl", sendFileByUrl),
);

buttons.clear.addEventListener("click", () => {
  responseField.value = "";
  setStatus("", "Готов");
});

const STORAGE_KEY = "green-api-creds";

function restoreCredentials() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const { idInstance, apiTokenInstance } = JSON.parse(raw);
    if (idInstance) idInstanceInput.value = idInstance;
    if (apiTokenInstance) apiTokenInput.value = apiTokenInstance;
  } catch {}
}

function persistCredentials() {
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        idInstance: idInstanceInput.value.trim(),
        apiTokenInstance: apiTokenInput.value.trim(),
      }),
    );
  } catch {}
}

idInstanceInput.addEventListener("change", persistCredentials);
apiTokenInput.addEventListener("change", persistCredentials);

restoreCredentials();
