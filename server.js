// server.js - Máy chủ trung gian giữa Web Executor và game Roblox
const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());                       // Cho phép trang web gọi API từ domain khác
app.use(express.json({ limit: "200kb" }));

// Mã bảo mật: đặt biến môi trường API_SECRET trên Render/Railway/Replit
const API_SECRET = process.env.API_SECRET || "doi-ma-nay-ngay";
const PORT = process.env.PORT || 3000;

const queue = [];  // Hàng đợi lệnh chờ Roblox lấy
const logs = [];   // Nhật ký gửi về cho Web Console
let nextId = 1;

// Ghi nhật ký (giữ tối đa 200 dòng gần nhất)
function addLog(source, message, level = "info") {
  logs.push({ id: nextId++, time: Date.now(), source, level, message: String(message).slice(0, 2000) });
  if (logs.length > 200) logs.shift();
}

// Kiểm tra mã bảo mật trong header "x-api-key"
function auth(req, res, next) {
  if (req.get("x-api-key") !== API_SECRET) {
    return res.status(401).json({ ok: false, error: "Sai API Secret Key" });
  }
  next();
}

// Kiểm tra máy chủ còn sống
app.get("/", (_req, res) => res.send("Script Hub server đang chạy"));

// Web gửi lệnh vào hàng đợi
app.post("/api/execute", auth, (req, res) => {
  const { code, target } = req.body || {};
  if (typeof code !== "string" || !code.trim()) {
    return res.status(400).json({ ok: false, error: "Thiếu mã lệnh" });
  }
  const cmd = { id: nextId++, code, target: typeof target === "string" ? target : "", createdAt: Date.now() };
  queue.push(cmd);
  addLog("server", "Đã nhận lệnh #" + cmd.id + " (mục tiêu: " + (cmd.target || "không có") + ")");
  res.json({ ok: true, id: cmd.id, queued: queue.length });
});

// Roblox lấy lệnh: trả về toàn bộ lệnh đang chờ rồi xóa khỏi hàng đợi
app.get("/api/fetch", auth, (_req, res) => {
  const commands = queue.splice(0, queue.length);
  res.json({ ok: true, commands });
});

// Roblox gửi kết quả thực thi về
app.post("/api/log", auth, (req, res) => {
  const { message, level, commandId } = req.body || {};
  addLog("roblox", (commandId ? "#" + commandId + " " : "") + (message || ""), level === "error" ? "error" : "info");
  res.json({ ok: true });
});

// Web đọc nhật ký mới (tham số ?after=<id cuối cùng đã thấy>)
app.get("/api/logs", auth, (req, res) => {
  const after = Number(req.query.after || 0);
  res.json({ ok: true, logs: logs.filter((l) => l.id > after) });
});

app.listen(PORT, () => console.log("Server chạy tại cổng " + PORT));
