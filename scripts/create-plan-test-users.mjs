// Plan test alanları için iki yardımcı kullanıcı oluşturur (Free org üye limitini doldurmak için).
// Kullanım: node scripts/create-plan-test-users.mjs
import fs from "node:fs";

const env = Object.fromEntries(
  fs.readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((line) => /^[A-Za-z_][A-Za-z0-9_]*=/.test(line))
    .map((line) => {
      const i = line.indexOf("=");
      return [line.slice(0, i), line.slice(i + 1).replace(/^["']|["']$/g, "")];
    })
);

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL veya SUPABASE_SERVICE_ROLE_KEY eksik.");

const users = [
  { email: "test-free-1@nebula.test", password: "NebulaTest123!" },
  { email: "test-free-2@nebula.test", password: "NebulaTest123!" },
];

for (const u of users) {
  const res = await fetch(`${url}/auth/v1/admin/users`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ ...u, email_confirm: true }),
  });
  const data = await res.json();
  if (!res.ok && !String(data?.msg || data?.message || "").includes("already")) {
    console.error("Hata:", u.email, data);
    process.exit(1);
  }
  console.log(`${u.email} -> ${data.id ?? "(zaten var)"}`);
}

// Mevcut kullanıcı listesinden id'leri tekrar oku
const listRes = await fetch(`${url}/auth/v1/admin/users?per_page=200`, {
  headers: { apikey: key, Authorization: `Bearer ${key}` },
});
const list = await listRes.json();
for (const u of users) {
  const found = (list.users ?? []).find((x) => x.email === u.email);
  console.log(`ID ${u.email}: ${found?.id}`);
}
