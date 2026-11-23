import path from "node:path";
import { expect, test } from "@playwright/test";

/**
 * Alur utama: daftar → buat mata kuliah → unggah PDF → tanya → klik sitasi → buat & kerjakan kuis.
 * Plus: akun lain tidak bisa membuka mata kuliah itu.
 */
const fixture = path.join(process.cwd(), "test/fixtures/graf-50hlm.pdf");
const password = `Uji-${Date.now().toString(36)}`;

test("alur utama mahasiswa", async ({ page, browser }) => {
  const email = `e2e-${Date.now()}@studymate.test`;

  // Daftar
  await page.goto("/register");
  await page.getByLabel("Nama").fill("Mahasiswa Uji");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Buat akun" }).click();
  await expect(page).toHaveURL(/\/app$/);

  // Buat mata kuliah
  await page.getByRole("button", { name: "Buat mata kuliah pertama" }).click();
  await page.getByLabel("Nama mata kuliah").fill("Struktur Diskrit");
  await page.getByLabel("Kode (opsional)").fill("if2120");
  await page.getByRole("button", { name: "Buat mata kuliah" }).click();
  const courseLink = page.getByRole("link", { name: /Struktur Diskrit/ });
  await expect(courseLink).toBeVisible();
  await expect(courseLink).toContainText("IF2120");
  await courseLink.click();
  await expect(page.getByRole("heading", { name: "Struktur Diskrit" })).toBeVisible();
  const courseUrl = page.url();

  // Unggah PDF lewat input file, tunggu sampai siap (jumlah halaman muncul)
  await page.locator('input[type="file"]').setInputFiles(fixture);
  await expect(page.getByText("50 hlm. ·")).toBeVisible({ timeout: 30_000 });

  // Tanya → jawaban dengan sitasi
  const ask = page.getByPlaceholder(/Tanya tentang materi/);
  await ask.fill("Kapan graf punya sirkuit Euler?");
  await ask.press("Enter");
  await expect(page).toHaveURL(/\?chat=/);
  const source = page.getByRole("button", { name: /^Sumber 1:/ }).first();
  await expect(source).toBeVisible();

  // Klik sitasi → viewer terbuka di halaman yang dikutip, dengan sorotan
  await page.locator("ol button.group").first().click();
  const viewer = page.getByRole("dialog", { name: /Dokumen/ });
  await expect(viewer).toBeVisible();
  await expect(viewer.getByText(/hlm\. \d+ \/ 50/)).toBeVisible();
  await expect(viewer.locator("mark.pdf-hl").first()).toBeAttached();
  await page.keyboard.press("Escape");

  // Buat kuis 5 soal → kerjakan dengan keyboard → hasil
  await page.getByRole("button", { name: "Buat kuis" }).click();
  const dialog = page.getByRole("dialog", { name: "Buat kuis" });
  await dialog.getByRole("radio", { name: "5" }).click();
  await dialog.getByRole("button", { name: "Buat 5 soal" }).click();
  await expect(page).toHaveURL(/\/quiz\//);
  // Soal yang tidak lolos validasi dibuang, jadi jumlahnya bisa < 5; baca dari penanda "1 / N".
  const counter = page.getByText(/^1 \/ \d+$/);
  await expect(counter).toBeVisible();
  const total = Number((await counter.textContent())!.split("/")[1]);
  expect(total).toBeGreaterThanOrEqual(3);
  for (let i = 0; i < total; i++) {
    await expect(page.getByText(`${i + 1} / ${total}`, { exact: true })).toBeVisible();
    const shortInput = page.getByLabel("Jawabanmu");
    if (await shortInput.isVisible()) await shortInput.fill("Dijkstra");
    else await page.getByRole("radio", { name: /^A / }).click();
    await page.keyboard.press("Enter");
  }
  await expect(page.getByText(/% benar/)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Sumber 1:/ }).first()).toBeVisible();

  // Akun lain tidak bisa membuka mata kuliah ini
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await otherPage.goto("/register");
  await otherPage.getByLabel("Nama").fill("Orang Lain");
  await otherPage.getByLabel("Email").fill(`lain-${Date.now()}@studymate.test`);
  await otherPage.getByLabel("Password").fill(password);
  await otherPage.getByRole("button", { name: "Buat akun" }).click();
  await expect(otherPage).toHaveURL(/\/app$/);
  await otherPage.goto(courseUrl);
  await expect(otherPage.getByText("Halaman ini tidak ada.")).toBeVisible();
  await expect(otherPage.getByText("Struktur Diskrit")).toHaveCount(0);
  await other.close();
});

test("command palette membuka mata kuliah baru", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Nama").fill("Pengguna Palette");
  await page.getByLabel("Email").fill(`palette-${Date.now()}@studymate.test`);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Buat akun" }).click();
  await expect(page).toHaveURL(/\/app$/);

  await page.keyboard.press("Control+k");
  const input = page.getByRole("combobox", { name: "Cari perintah" });
  await expect(input).toBeFocused();
  await input.fill("baru");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Nama mata kuliah")).toBeVisible();
});
