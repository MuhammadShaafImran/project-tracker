import type { InternProfile, User } from "@prisma/client";
import { ENGAGEMENTS, ENGAGEMENT_LABEL, INTERN_STATUSES, INTERN_STATUS_LABEL } from "@/lib/constants";
import { toDateInput } from "@/lib/format";

type Mentor = Pick<User, "id" | "name">;

export function InternForm({
  action,
  profile,
  account,
  mentors,
  submitLabel,
}: {
  action: (formData: FormData) => Promise<void>;
  profile?: InternProfile | null;
  account?: Pick<User, "name" | "email"> | null;
  mentors: Mentor[];
  submitLabel: string;
}) {
  return (
    <form action={action} className="stack">
      {profile ? <input type="hidden" name="internId" value={profile.id} /> : null}

      <section className="card">
        <h2 className="section-title" style={{ marginBottom: 4 }}>
          Account
        </h2>
        <p className="text-sm text-body" style={{ marginBottom: 20 }}>
          HR creates accounts. The intern signs in with this email and password.
        </p>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="name">Full name</label>
            <input id="name" name="name" className="input" required defaultValue={account?.name ?? ""} />
          </div>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              className="input"
              required
              defaultValue={account?.email ?? ""}
              placeholder="name@company.com"
            />
          </div>
          <div className="field">
            <label htmlFor="password">{profile ? "New password (optional)" : "Initial password"}</label>
            <input
              id="password"
              name="password"
              type="password"
              className="input"
              minLength={8}
              required={!profile}
              placeholder={profile ? "Leave blank to keep current" : "At least 8 characters"}
              autoComplete="new-password"
            />
          </div>
          <div className="field">
            <label htmlFor="mentorId">Mentor / project lead</label>
            <select id="mentorId" name="mentorId" className="select" defaultValue={profile?.mentorId ?? ""}>
              <option value="">Not assigned</option>
              {mentors.map((mentor) => (
                <option key={mentor.id} value={mentor.id}>
                  {mentor.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="section-title" style={{ marginBottom: 20 }}>
          Internship
        </h2>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="joiningDate">Joining date</label>
            <input
              id="joiningDate"
              name="joiningDate"
              type="date"
              className="input"
              required
              defaultValue={toDateInput(profile?.joiningDate)}
            />
          </div>
          <div className="field">
            <label htmlFor="completionDate">Completion date</label>
            <input
              id="completionDate"
              name="completionDate"
              type="date"
              className="input"
              defaultValue={toDateInput(profile?.completionDate)}
            />
            <span className="hint">Tenure is calculated from joining to completion (or today).</span>
          </div>
          <div className="field">
            <label htmlFor="hoursPerWeek">Hours per week</label>
            <input
              id="hoursPerWeek"
              name="hoursPerWeek"
              type="number"
              min={1}
              max={80}
              className="input"
              defaultValue={profile?.hoursPerWeek ?? 40}
            />
          </div>
          <div className="field">
            <label htmlFor="engagement">Engagement</label>
            <select
              id="engagement"
              name="engagement"
              className="select"
              defaultValue={profile?.engagement ?? "FULL_TIME"}
            >
              {ENGAGEMENTS.map((value) => (
                <option key={value} value={value}>
                  {ENGAGEMENT_LABEL[value]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="status">Status</label>
            <select id="status" name="status" className="select" defaultValue={profile?.status ?? "ACTIVE"}>
              {INTERN_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {INTERN_STATUS_LABEL[value]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <span className="label">Compensation</span>
            <label className="checkbox-row" style={{ minHeight: 36 }}>
              <input type="checkbox" name="paid" defaultChecked={profile?.paid ?? false} />
              Paid internship
            </label>
            <span className="hint">Paid status is only visible to HR, the CEO and the intern.</span>
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="section-title" style={{ marginBottom: 20 }}>
          Profile
        </h2>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="university">University</label>
            <input id="university" name="university" className="input" defaultValue={profile?.university ?? ""} />
          </div>
          <div className="field">
            <label htmlFor="degree">Degree</label>
            <input id="degree" name="degree" className="input" defaultValue={profile?.degree ?? ""} />
          </div>
          <div className="field">
            <label htmlFor="phone">Phone</label>
            <input id="phone" name="phone" className="input" defaultValue={profile?.phone ?? ""} />
          </div>
          <div className="field">
            <label htmlFor="emergencyContact">Emergency contact</label>
            <input
              id="emergencyContact"
              name="emergencyContact"
              className="input"
              defaultValue={profile?.emergencyContact ?? ""}
              placeholder="Name · phone"
            />
          </div>
          <div className="field field-full">
            <label htmlFor="skills">Skills</label>
            <input
              id="skills"
              name="skills"
              className="input"
              defaultValue={profile?.skills ?? ""}
              placeholder="React, TypeScript, UX research"
            />
          </div>
          <div className="field field-full">
            <label htmlFor="notes">Notes</label>
            <textarea id="notes" name="notes" className="textarea" defaultValue={profile?.notes ?? ""} />
          </div>
        </div>
      </section>

      <div className="row">
        <button type="submit" className="btn btn-primary">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
