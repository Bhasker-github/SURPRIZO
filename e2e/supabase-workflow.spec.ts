import { randomBytes, randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

interface TestAccount {
  id: string;
  email: string;
  password: string;
}

interface TestFixture {
  accounts: {
    customer: TestAccount;
    owner: TestAccount;
    admin: TestAccount;
    network: TestAccount;
  };
  projectIds: [string, string];
}

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing ${name}. Configure the staging E2E environment before running Playwright.`);
  }
  return value;
}

function createStagingClient(): SupabaseClient {
  const supabaseUrl = requiredEnv("NEXT_PUBLIC_SUPABASE_URL");
  const projectRef = requiredEnv("E2E_STAGING_PROJECT_REF");
  const productionProjectRef = requiredEnv("E2E_PRODUCTION_PROJECT_REF");
  const confirmation = requiredEnv("E2E_ALLOW_STAGING_MUTATIONS");
  const baseURL = new URL(process.env.E2E_BASE_URL || "http://127.0.0.1:3000");
  const projectUrl = new URL(supabaseUrl);
  const refFromUrl = projectUrl.hostname.match(/^([a-z0-9]+)\.supabase\.co$/)?.[1];

  if (!refFromUrl || refFromUrl !== projectRef) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL must point to the explicitly configured staging project.");
  }
  if (projectRef === productionProjectRef) {
    throw new Error("The staging and production Supabase project references must be different.");
  }
  if (confirmation !== "I_UNDERSTAND_E2E_CREATES_AND_DELETES_STAGING_DATA") {
    throw new Error("Set E2E_ALLOW_STAGING_MUTATIONS to the exact staging-data confirmation value.");
  }
  if (!["localhost", "127.0.0.1"].includes(baseURL.hostname)) {
    const stagingAppHost = requiredEnv("E2E_STAGING_APP_HOST").toLowerCase();
    const productionAppHost = requiredEnv("E2E_PRODUCTION_APP_HOST").toLowerCase();
    if (baseURL.hostname.toLowerCase() !== stagingAppHost || stagingAppHost === productionAppHost) {
      throw new Error("E2E_BASE_URL must use the explicitly configured staging app host.");
    }
  }

  return createClient(supabaseUrl, requiredEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function createFixture(supabase: SupabaseClient): Promise<TestFixture> {
  const accounts: TestAccount[] = [];
  const testRunId = randomUUID();
  const password = `${randomBytes(24).toString("base64url")}A1!`;

  try {
    for (const [role, fullName] of [
      ["customer", "E2E Customer"],
      ["owner", "E2E Theatre Owner"],
      ["admin", "E2E Administrator"],
      ["network", "E2E Network Operator"],
    ]) {
      const email = `e2e-${role}-${testRunId}@example.com`;
      const { data, error } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      if (error || !data.user) {
        throw new Error(`Unable to create disposable ${role} account: ${error?.message || "No user returned."}`);
      }
      accounts.push({ id: data.user.id, email, password });

      if (role === "admin" || role === "network") {
        const { error: profileError } = await supabase
          .from("profiles")
          .update({ role })
          .eq("id", data.user.id);
        if (profileError) {
          throw new Error(`Unable to assign the disposable ${role} role: ${profileError.message}`);
        }
      }
    }

    const customer = accounts[0];
    const { data: projects, error: projectError } = await supabase
      .from("surprise_projects")
      .insert([
        {
          user_id: customer.id,
          category_slug: "birthday",
          title: `E2E Slot Approval ${testRunId.slice(0, 8)}`,
          receiver_name: "E2E Recipient",
          sender_name: "E2E Customer",
          personal_message: "Disposable Playwright booking fixture.",
          status: "ready",
        },
        {
          user_id: customer.id,
          category_slug: "birthday",
          title: `E2E Slot Conflict ${testRunId.slice(0, 8)}`,
          receiver_name: "E2E Recipient",
          sender_name: "E2E Customer",
          personal_message: "Disposable Playwright conflict fixture.",
          status: "ready",
        },
      ])
      .select("id");
    if (projectError || !projects || projects.length !== 2) {
      throw new Error(`Unable to create disposable booking projects: ${projectError?.message || "Expected two projects."}`);
    }

    return {
      accounts: {
        customer: accounts[0],
        owner: accounts[1],
        admin: accounts[2],
        network: accounts[3],
      },
      projectIds: [projects[0].id, projects[1].id],
    };
  } catch (error) {
    await cleanupFixture(supabase, accounts);
    throw error;
  }
}

async function cleanupFixture(
  supabase: SupabaseClient,
  accounts: TestAccount[],
): Promise<void> {
  if (accounts.length === 0) return;
  const userIds = accounts.map((account) => account.id);
  const { error: bookingError } = await supabase
    .from("bookings")
    .delete()
    .in("user_id", userIds);
  if (bookingError) throw new Error(`Unable to clean up disposable bookings: ${bookingError.message}`);

  const { data: applications, error: applicationReadError } = await supabase
    .from("venue_partner_applications")
    .select("id, document_paths, venue_id")
    .in("user_id", userIds);
  if (applicationReadError) {
    throw new Error(`Unable to inspect disposable theatre applications for cleanup: ${applicationReadError.message}`);
  }

  const documentPaths = (applications || []).flatMap((application) => application.document_paths || []);
  if (documentPaths.length > 0) {
    const { error } = await supabase.storage
      .from("venue-application-documents")
      .remove(documentPaths);
    if (error) throw new Error(`Unable to clean up disposable application documents: ${error.message}`);
  }

  const venueIds = (applications || [])
    .map((application) => application.venue_id)
    .filter((venueId): venueId is string => Boolean(venueId));
  if (venueIds.length > 0) {
    const { error } = await supabase.from("venues").delete().in("id", venueIds);
    if (error) throw new Error(`Unable to clean up disposable venues: ${error.message}`);
  }

  const { error: applicationDeleteError } = await supabase
    .from("venue_partner_applications")
    .delete()
    .in("user_id", userIds);
  if (applicationDeleteError) {
    throw new Error(`Unable to clean up disposable theatre applications: ${applicationDeleteError.message}`);
  }

  const { error: projectError } = await supabase
    .from("surprise_projects")
    .delete()
    .in("user_id", userIds);
  if (projectError) throw new Error(`Unable to clean up disposable projects: ${projectError.message}`);

  for (const account of accounts.reverse()) {
    const { error } = await supabase.auth.admin.deleteUser(account.id);
    if (error) throw new Error(`Unable to delete disposable E2E account: ${error.message}`);
  }
}

async function signIn(page: Page, account: TestAccount): Promise<void> {
  await page.goto("/auth");
  await page.getByLabel("Email address").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

async function signOut(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/auth$/);
}

function tomorrowLocalDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

async function submitBooking(
  page: Page,
  venueId: string,
  projectId: string,
  date: string,
  slot: string,
): Promise<string> {
  await page.goto(`/book?venueId=${venueId}&projectId=${projectId}`);
  await expect(page.getByRole("heading", { name: "Book Your Big Screen Slot" })).toBeVisible();
  await page.getByLabel("Date").fill(date);
  await page.getByPlaceholder("Select above or enter slot").fill(slot);
  await page.getByLabel(/I confirm I own rights/).check();
  await page.getByRole("button", { name: "Submit Booking Request" }).click();
  await expect(page.getByRole("heading", { name: "Booking Request Received" })).toBeVisible();
  return (await page.locator("span.font-mono").innerText()).trim();
}

test("customer, theatre application, booking, notifications, and role portals use live staging Supabase", async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const supabase = createStagingClient();
  const fixture = await createFixture(supabase);
  const page = await browser.newPage();

  try {
    await signIn(page, fixture.accounts.customer);
    await expect(page.locator("header")).toContainText("customer");
    await expect(page.getByRole("heading", { name: /Dashboard/i })).toBeVisible();
    await page.goto("/theatre");
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto("/network");
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/dashboard$/);
    await signOut(page);

    await signIn(page, fixture.accounts.network);
    await expect(page.locator("header")).toContainText("network");
    await page.goto("/network");
    await expect(page).toHaveURL(/\/network$/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/network$/);
    await signOut(page);

    const venueName = `E2E Theatre ${randomUUID().slice(0, 8)}`;
    await signIn(page, fixture.accounts.owner);
    await page.getByLabel("Business / brand name").fill(`${venueName} Business`);
    await page.getByLabel("Legal business name").fill(`${venueName} Legal`);
    await page.getByLabel("Theatre name").fill(venueName);
    await page.getByLabel("Street address").fill("100 Test Street");
    await page.getByLabel("Area").fill("Test District");
    await page.getByLabel("City").fill("Bengaluru");
    await page.getByLabel("State").fill("Karnataka");
    await page.getByLabel("Postal code").fill("560001");
    await page.getByLabel("Contact name").fill("E2E Theatre Owner");
    await page.getByLabel("Contact email").fill(fixture.accounts.owner.email);
    await page.getByLabel("Contact phone").fill("9000000000");
    await page.getByLabel("Screen name").fill("E2E Main Screen");
    await page.getByLabel("Screen type / dimensions").fill("Cinema LED, 42 ft x 22 ft");
    await page.getByLabel(/Seat capacity/).fill("120");
    await page.getByLabel("Indicative price (INR)").fill("10000");
    await page.locator('input[type="file"]').setInputFiles({
      name: "e2e-proof.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF"),
    });
    await page.getByRole("button", { name: "Submit for admin review" }).click();
    await expect(page.getByText("Your application is being reviewed")).toBeVisible();
    await signOut(page);

    await signIn(page, fixture.accounts.admin);
    await expect(page.locator("header")).toContainText("admin");
    await expect(page.getByRole("heading", { name: "Operations dashboard" })).toBeVisible();
    await page.getByRole("searchbox", { name: "Search admin console" }).fill(venueName);
    await page.getByRole("button", { name: /Preview:/ }).click();
    const previewDialog = page.getByRole("dialog");
    await expect(previewDialog).toBeVisible();
    await expect(previewDialog.locator("iframe")).toBeVisible();
    await previewDialog.getByRole("button", { name: "Close" }).click();
    page.once("dialog", (dialog) => void dialog.accept());
    await page.getByRole("button", { name: "Approve and list venue" }).click();
    await expect(page.getByRole("status")).toContainText("Theatre application approved.");
    const auditHistory = page.locator("#application-audit");
    await expect(auditHistory.getByText(venueName, { exact: true })).toBeVisible();
    await expect(auditHistory.getByText("approved", { exact: true })).toBeVisible();
    await expect(auditHistory.getByText(fixture.accounts.admin.email, { exact: true })).toBeVisible();

    const { data: venue, error: venueError } = await supabase
      .from("venues")
      .select("id")
      .eq("owner_user_id", fixture.accounts.owner.id)
      .single();
    if (venueError || !venue) {
      throw new Error(`Approved staging venue was not created: ${venueError?.message || "No venue returned."}`);
    }
    await page.goto("/venues");
    await page.getByPlaceholder("Search venue, area, or city...").fill(venueName);
    await expect(page.getByRole("heading", { name: venueName })).toBeVisible();
    await signOut(page);

    await signIn(page, fixture.accounts.customer);
    const bookingDate = tomorrowLocalDate();
    const firstSlot = "11:30 AM Interval";
    const secondSlot = "02:30 PM Matinee";
    const blockSlot = "06:30 PM Prime";
    const firstReference = await submitBooking(
      page,
      venue.id,
      fixture.projectIds[0],
      bookingDate,
      firstSlot,
    );

    await page.goto(`/book?venueId=${venue.id}&projectId=${fixture.projectIds[1]}`);
    await expect(page.getByRole("heading", { name: "Book Your Big Screen Slot" })).toBeVisible();
    await page.getByLabel("Date").fill(bookingDate);
    await expect(page.getByRole("button", { name: firstSlot })).toBeDisabled();
    await page.getByPlaceholder("Select above or enter slot").fill(firstSlot);
    await page.getByLabel(/I confirm I own rights/).check();
    await page.getByRole("button", { name: "Submit Booking Request" }).click();
    await expect(page.getByRole("alert")).toContainText("already reserved");

    const secondReference = await submitBooking(
      page,
      venue.id,
      fixture.projectIds[1],
      bookingDate,
      secondSlot,
    );
    await signOut(page);

    await signIn(page, fixture.accounts.owner);
    await expect(page.locator("header")).toContainText("venue partner");
    await page.goto("/theatre");
    await page.getByLabel("Date").fill(bookingDate);

    await page.getByRole("button", { name: "Notifications" }).click();
    await expect(page.getByText("New booking request", { exact: true })).toBeVisible();

    const firstRequest = page.locator("article").filter({ hasText: firstReference });
    await firstRequest.getByRole("button", { name: "Approve Slot" }).click();
    await expect(firstRequest).toContainText("Venue Approved");

    const secondRequest = page.locator("article").filter({ hasText: secondReference });
    await secondRequest.getByPlaceholder("Approval note or required decline reason…").fill("E2E test slot unavailable");
    await secondRequest.getByRole("button", { name: "Decline" }).click();
    await expect(secondRequest).toContainText("Rejected");

    const blockCard = page.getByText(blockSlot, { exact: true }).locator("../..");
    await blockCard.getByRole("button", { name: "Block Slot" }).click();
    await expect(blockCard.getByText("blocked", { exact: true })).toBeVisible();
    await blockCard.getByRole("button", { name: "Unblock Slot" }).click();
    await expect(blockCard.getByText("available", { exact: true })).toBeVisible();
    await signOut(page);

    await signIn(page, fixture.accounts.customer);
    await page.goto("/dashboard");
    await expect(page.getByText("Venue Approved", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Rejected", { exact: true }).first()).toBeVisible();
    await page.getByRole("button", { name: "Notifications" }).click();
    await expect(page.getByText("Venue approved your slot", { exact: true })).toBeVisible();
    await expect(page.getByText("Venue declined your slot", { exact: true })).toBeVisible();
    await signOut(page);

    await signIn(page, fixture.accounts.admin);
    await page.goto("/theatre");
    await expect(page).toHaveURL(/\/theatre$/);
    await expect(page.getByText(venueName, { exact: true }).first()).toBeVisible();
    await signOut(page);
  } finally {
    await page.close();
    await cleanupFixture(supabase, Object.values(fixture.accounts));
  }
});
