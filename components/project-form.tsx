import type { Project } from "@prisma/client";
import {
  PROJECT_NATURES,
  PROJECT_NATURE_LABEL,
  PROJECT_STATUSES,
  PROJECT_STATUS_LABEL,
  PROJECT_TYPES,
  PROJECT_TYPE_LABEL,
} from "@/lib/constants";
import { toDateInput } from "@/lib/format";

type Option = { id: string; label: string };

export function ProjectForm({
  action,
  project,
  leads,
  interns,
  submitLabel,
  showLeadSelect,
}: {
  action: (formData: FormData) => Promise<void>;
  project?: Project | null;
  leads: Option[];
  interns?: Option[];
  submitLabel: string;
  showLeadSelect: boolean;
}) {
  return (
    <form action={action} className="stack">
      {project ? <input type="hidden" name="projectId" value={project.id} /> : null}

      <section className="card">
        <div className="form-grid">
          <div className="field field-full">
            <label htmlFor="title">Project title</label>
            <input id="title" name="title" className="input" required defaultValue={project?.title ?? ""} />
          </div>
          <div className="field field-full">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              className="textarea"
              defaultValue={project?.description ?? ""}
              placeholder="What is being built or researched, and what does done look like?"
            />
          </div>
          <div className="field">
            <label htmlFor="nature">Nature</label>
            <select id="nature" name="nature" className="select" defaultValue={project?.nature ?? "DEVELOPMENT"}>
              {PROJECT_NATURES.map((value) => (
                <option key={value} value={value}>
                  {PROJECT_NATURE_LABEL[value]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="type">Type</label>
            <select id="type" name="type" className="select" defaultValue={project?.type ?? "INDEPENDENT"}>
              {PROJECT_TYPES.map((value) => (
                <option key={value} value={value}>
                  {PROJECT_TYPE_LABEL[value]}
                </option>
              ))}
            </select>
          </div>
          {showLeadSelect ? (
            <div className="field">
              <label htmlFor="leadId">Project lead</label>
              <select id="leadId" name="leadId" className="select" defaultValue={project?.leadId ?? ""}>
                {leads.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className="field">
            <label htmlFor="status">Status</label>
            <select id="status" name="status" className="select" defaultValue={project?.status ?? "NOT_STARTED"}>
              {PROJECT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {PROJECT_STATUS_LABEL[value]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="startDate">Start date</label>
            <input
              id="startDate"
              name="startDate"
              type="date"
              className="input"
              required
              defaultValue={toDateInput(project?.startDate)}
            />
          </div>
          <div className="field">
            <label htmlFor="expectedEndDate">Expected completion</label>
            <input
              id="expectedEndDate"
              name="expectedEndDate"
              type="date"
              className="input"
              required
              defaultValue={toDateInput(project?.expectedEndDate)}
            />
          </div>
          {project ? (
            <div className="field">
              <label htmlFor="actualEndDate">Actual completion</label>
              <input
                id="actualEndDate"
                name="actualEndDate"
                type="date"
                className="input"
                defaultValue={toDateInput(project.actualEndDate)}
              />
              <span className="hint">Filled automatically when the status becomes Completed.</span>
            </div>
          ) : null}
        </div>
      </section>

      {interns ? (
        <section className="card">
          <h2 className="section-title" style={{ marginBottom: 4 }}>
            Assign interns
          </h2>
          <p className="text-sm text-body" style={{ marginBottom: 16 }}>
            Shared projects usually have two or more interns; independent projects have one.
          </p>
          <div
            style={{
              display: "grid",
              gap: 10,
              gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
            }}
          >
            {interns.map((intern) => (
              <label key={intern.id} className="checkbox-row">
                <input type="checkbox" name="internIds" value={intern.id} />
                {intern.label}
              </label>
            ))}
          </div>
        </section>
      ) : null}

      <div className="row">
        <button type="submit" className="btn btn-primary">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
