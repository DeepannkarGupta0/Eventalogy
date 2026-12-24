import * as fs from "fs";
import * as path from "path";

/**
 * Static security assertions for the plan approval gate and first-party
 * analytics. These guard the security rules that keep clients from creating
 * enquiries or reading analytics directly.
 */
describe("Firestore rules: inquiry approval gate & analytics", () => {
  const rules = fs.readFileSync(
    path.resolve(__dirname, "../../../eventology_app/firestore.rules"),
    "utf8"
  );

  it("does not allow clients to create enquiries directly", () => {
    const match = rules.match(/match \/enquiries\/\{enquiryId\} \{[\s\S]*?\n    \}/);
    expect(match).not.toBeNull();
    const block = match![0];
    expect(block).not.toMatch(/allow create:\s*if isAuthenticated\(\)/);
    expect(block).toMatch(/allow create:\s*if isAdmin\(\);/);
  });

  it("keeps plan approvals, shortlists and analytics backend-only", () => {
    expect(rules).toMatch(/match \/plan_approvals\/\{docId\} \{[\s\S]*?allow write: if false;/);
    expect(rules).toMatch(/match \/user_shortlists\/\{docId\} \{ allow read, write: if false; \}/);
    expect(rules).toMatch(/match \/analytics_events\/\{docId\} \{ allow read, write: if false; \}/);
  });
});
